#!/usr/bin/env python3
"""Daily OPM data sync — check for updates, download, and import into PostgreSQL.

Uses OPM's Federal Workforce Data API (https://data.opm.gov/get-data/api-access, no authentication):
  GET https://data.opm.gov/api/v1/files/{dataset}?current=true          lists each month's current file
  GET https://data.opm.gov/api/v1/files/{dataset}/{year}/{month}/{version}/download   streams it as Parquet

Each Parquet file is converted to the pipe-delimited TXT that import.py loads.

Usage:
    python3 scripts/download.py                       # daily sync (last 3 months)
    python3 scripts/download.py --months 18           # backfill 18 months
    python3 scripts/download.py --dataset employment  # one dataset only
    python3 scripts/download.py --dry-run             # preview without downloading
    python3 scripts/download.py --no-import           # download only
    python3 scripts/download.py --latest-only         # skip older versions
"""

import argparse
import hashlib
import os
import subprocess
import sys
import time
from datetime import datetime, timedelta

import psycopg2
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.csv as pacsv
import pyarrow.parquet as pq
import requests

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

API_BASE = "https://data.opm.gov/api/v1/files"
DATASETS = ["employment", "accessions", "separations"]
LIST_TIMEOUT = 30
DOWNLOAD_TIMEOUT = 600
RETRIES = 4
TRANSIENT_STATUS = {429, 500, 502, 503, 504}

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
IMPORT_SCRIPT = os.path.join(SCRIPTS_DIR, "import.py")


# ---------------------------------------------------------------------------
# Database helpers
# ---------------------------------------------------------------------------

def get_connection():
    """Return a psycopg2 connection using DATABASE_URL or local defaults."""
    dsn = os.environ.get("DATABASE_URL")
    if dsn:
        return psycopg2.connect(dsn)
    return psycopg2.connect(port=5433, dbname="fedwork")


def get_imported_hashes() -> set[str]:
    """Return file hashes already imported (status='complete')."""
    try:
        conn = get_connection()
        cur = conn.cursor()
        cur.execute("SELECT file_hash FROM data_imports WHERE status = 'complete'")
        hashes = {row[0] for row in cur.fetchall()}
        conn.close()
        return hashes
    except Exception as exc:
        log(f"Warning: could not query data_imports: {exc}")
        return set()


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def log(msg: str) -> None:
    ts = datetime.now().strftime("%H:%M:%S")
    print(f"[{ts}] {msg}")


def sha256_hash(filepath: str) -> str:
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def generate_months(count: int) -> list[str]:
    """Generate YYYYMM strings going back `count` months from today."""
    months: list[str] = []
    dt = datetime.now().replace(day=1)
    for _ in range(count):
        months.append(dt.strftime("%Y%m"))
        dt -= timedelta(days=1)
        dt = dt.replace(day=1)
    return months


class OpmApiError(Exception):
    """OPM's API kept answering with a transient error; carries the request and the last response."""


def get_with_retry(url: str, params: dict[str, str], stream: bool, timeout: int) -> requests.Response:
    """GET with backoff on network errors, 429 and 5xx; other HTTP errors raise at once."""
    for attempt in range(1, RETRIES + 1):
        try:
            resp = requests.get(url, params=params, stream=stream, timeout=timeout)
            if resp.status_code in TRANSIENT_STATUS:
                raise OpmApiError(f"GET {resp.url} -> {resp.status_code}: {resp.text[:300]}")
            resp.raise_for_status()
            return resp
        except (requests.ConnectionError, requests.Timeout, OpmApiError) as exc:
            if attempt == RETRIES:
                raise
            wait = 2 ** attempt
            log(f"Warning: attempt {attempt} of {RETRIES} failed ({exc}); retrying in {wait}s")
            time.sleep(wait)
    raise AssertionError("unreachable")


# ---------------------------------------------------------------------------
# Discovery
# ---------------------------------------------------------------------------

def discover_files(datasets: list[str], months: list[str], all_versions: bool) -> list[dict]:
    """List each dataset's files on OPM and keep those in the month window."""
    found: list[dict] = []
    params = {} if all_versions else {"current": "true"}
    for dataset in datasets:
        files = get_with_retry(f"{API_BASE}/{dataset}", params, False, LIST_TIMEOUT).json()
        for f in files:
            month = f"{f['year']}{f['month']}"
            if month not in months:
                continue
            found.append({
                "dataset": dataset,
                "month": month,
                "version": f["version"],
                "filename": f"{dataset}_{month}_{f['version']}.txt",
                "url": f"{API_BASE}/{dataset}/{f['year']}/{f['month']}/{f['version']}/download",
            })
    print(f"  Found {len(found)} files.")
    found.sort(key=lambda x: (x["dataset"], x["month"], x["version"]), reverse=True)
    return found


# ---------------------------------------------------------------------------
# Download & import
# ---------------------------------------------------------------------------

def parquet_to_txt(parquet_path: str, txt_path: str) -> None:
    """Write the Parquet file as import.py's pipe-delimited TXT, a batch at a time.

    Nulls become empty fields. Some tenure texts put words in double quotes, which COPY's CSV mode would read as
    quoting, so they become single quotes; a value with the delimiter or a newline makes the writer raise.
    """
    source = pq.ParquetFile(parquet_path)
    options = pacsv.WriteOptions(include_header=True, delimiter="|", quoting_style="none", quoting_header="none")
    with pacsv.CSVWriter(txt_path, source.schema_arrow, write_options=options) as writer:
        for batch in source.iter_batches(batch_size=100_000):
            columns = [
                pc.replace_substring(c, '"', "'") if pa.types.is_string(c.type) or pa.types.is_large_string(c.type) else c
                for c in batch.columns
            ]
            writer.write_batch(pa.record_batch(columns, schema=batch.schema))


def download_file(url: str, dest_path: str) -> bool:
    """Stream-download a Parquet file and convert it to dest_path's TXT. Returns True on success."""
    parquet_path = dest_path + ".parquet"
    tmp_path = dest_path + ".tmp"
    try:
        resp = get_with_retry(url, {}, True, DOWNLOAD_TIMEOUT)
        downloaded = 0
        with open(parquet_path, "wb") as f:
            for chunk in resp.iter_content(chunk_size=1 << 20):
                f.write(chunk)
                downloaded += len(chunk)
                print(f"\r    {downloaded / (1 << 20):.1f} MB", end="", flush=True)
        print(f"\r    {downloaded / (1 << 20):.1f} MB Parquet, converting ...          ")
        parquet_to_txt(parquet_path, tmp_path)
        os.rename(tmp_path, dest_path)
        print(f"    -> {os.path.basename(dest_path)}")
        return True
    except Exception as exc:
        print(f"\n    Download failed: {url}: {exc}")
        for p in (tmp_path, dest_path):
            if os.path.exists(p):
                os.remove(p)
        return False
    finally:
        if os.path.exists(parquet_path):
            os.remove(parquet_path)


def run_import(dataset: str, filepath: str) -> bool:
    """Run scripts/import.py for a given file."""
    result = subprocess.run(
        [sys.executable, IMPORT_SCRIPT, dataset, filepath],
        capture_output=False,
    )
    return result.returncode == 0


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(
        description="Daily OPM data sync — check, download, import.",
    )
    parser.add_argument(
        "--dry-run", action="store_true",
        help="Show what would be downloaded without action.",
    )
    parser.add_argument(
        "--months", type=int, default=3,
        help="How many months back to check (default: 3).",
    )
    parser.add_argument(
        "--dataset", choices=DATASETS,
        help="Sync only one dataset.",
    )
    parser.add_argument(
        "--no-import", action="store_true",
        help="Download files but skip database import.",
    )
    parser.add_argument(
        "--latest-only", action="store_true",
        help="Deprecated: keeping only the latest version is now the default.",
    )
    parser.add_argument(
        "--all-versions", action="store_true",
        help="Import every available version of each month "
             "(default: latest version only, to avoid double-counting).",
    )
    args = parser.parse_args()

    if args.months < 1:
        sys.exit("Error: --months must be a positive integer.")

    t0 = time.time()
    os.makedirs(DATA_DIR, exist_ok=True)

    target_datasets = [args.dataset] if args.dataset else DATASETS
    months = generate_months(args.months)

    log("OPM Data Sync")
    print(f"  Datasets: {', '.join(target_datasets)}")
    print(f"  Window:   {months[-1]} to {months[0]} ({len(months)} months)")
    print(f"  Output:   {DATA_DIR}/")
    print()

    # What's already imported?
    imported_hashes = get_imported_hashes()
    log(f"{len(imported_hashes)} file(s) already in database.")
    print()

    # Discover available files on OPM
    log("Discovering available files ...")
    available = discover_files(target_datasets, months, args.all_versions)

    if not available:
        log("No files found on OPM. Data may not be published yet.")
        return

    # Keep only the highest version per dataset-month unless --all-versions.
    # Importing multiple versions of the same month would double-count it.
    if not args.all_versions:
        best: dict[tuple[str, str], dict] = {}
        for item in available:
            key = (item["dataset"], item["month"])
            if key not in best or item["version"] > best[key]["version"]:
                best[key] = item
        available = sorted(best.values(), key=lambda x: (x["dataset"], x["month"]), reverse=True)
        log(f"Latest version per month: {len(available)} file(s).")

    # Employment is a point-in-time snapshot dataset: the app assumes the
    # employment table holds exactly one (the latest) month, so only the
    # newest available employment month is processed. Accessions and
    # separations are flow datasets and accumulate months.
    emp_months = [i["month"] for i in available if i["dataset"] == "employment"]
    if emp_months:
        newest_emp = max(emp_months)
        before = len(available)
        available = [
            i for i in available
            if i["dataset"] != "employment" or i["month"] == newest_emp
        ]
        dropped = before - len(available)
        if dropped:
            log(f"Employment: newest month {newest_emp} only ({dropped} older file(s) skipped).")

    # Determine what needs downloading/importing
    to_process: list[dict] = []
    skipped = 0

    for item in available:
        dest = os.path.join(DATA_DIR, item["filename"])
        item["filepath"] = dest

        if os.path.isfile(dest):
            file_hash = sha256_hash(dest)
            if file_hash in imported_hashes:
                skipped += 1
                continue
            # File on disk but not in DB — needs import only
            item["needs_download"] = False
        else:
            item["needs_download"] = True

        to_process.append(item)

    print()
    log(f"{skipped} up-to-date, {len(to_process)} to process.")

    if not to_process:
        elapsed = time.time() - t0
        log(f"Everything current. ({elapsed:.0f}s)")
        return

    # Dry run output
    if args.dry_run:
        print()
        for item in to_process:
            action = "download+import" if item["needs_download"] else "import-only"
            print(f"  [{action:16s}] {item['filename']}")
        log(f"Dry run complete. {len(to_process)} file(s) would be processed.")
        return

    # Process files
    print()
    success = 0
    failed = 0

    for i, item in enumerate(to_process, 1):
        log(f"[{i}/{len(to_process)}] {item['filename']}")

        if item["needs_download"]:
            if not download_file(item["url"], item["filepath"]):
                failed += 1
                continue

        if args.no_import:
            success += 1
            continue

        if run_import(item["dataset"], item["filepath"]):
            success += 1
        else:
            log(f"  FAILED to import {item['filename']}")
            failed += 1

    elapsed = time.time() - t0
    print()
    log(f"Done. {success} succeeded, {failed} failed. ({elapsed:.0f}s)")

    if failed > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
