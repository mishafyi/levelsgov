#!/usr/bin/env python3
"""Daily OPM data sync: each month's current file from OPM's Federal Workforce Data API, loaded into Postgres by
DuckDB.

  GET https://data.opm.gov/api/v1/files/{dataset}?current=true    lists each month's current file
  DuckDB reads the file's Parquet from .../{dataset}/{year}/{month}/{version}/download and writes it into Postgres
  through its postgres extension, in one transaction that replaces that month's rows. Employment is a snapshot:
  only its newest month is loaded, and it replaces the table.

Files already loaded (by name, which carries OPM's version) are skipped. After a load the app's caches are
revalidated and the sitemap's URLs go to IndexNow (Bing, Yandex, Seznam, Naver, Yep), since every data page changed.

Usage:
    python3 scripts/download.py                       # daily sync (last 3 months)
    python3 scripts/download.py --months 18           # backfill 18 months
    python3 scripts/download.py --dataset employment  # one dataset only
    python3 scripts/download.py --dry-run             # preview without loading
"""

import argparse
import os
import subprocess
import sys
import time
import urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta

import psycopg2
import requests
from requests.adapters import HTTPAdapter
from urllib3.util import Retry

API_BASE = "https://data.opm.gov/api/v1/files"
DATASETS = ["employment", "accessions", "separations"]
# Postgres column types to the DuckDB types their text values are cast to; text columns stay text.
DUCKDB_TYPE = {"integer": "INTEGER", "bigint": "BIGINT", "numeric": "DOUBLE", "double precision": "DOUBLE", "date": "DATE"}
EXTENSION_DIRECTORY = os.environ.get("DUCKDB_EXTENSION_DIRECTORY", "/opt/duckdb-extensions")
LIST_TIMEOUT = 30
RETRIES = 4
TRANSIENT_STATUS = {429, 500, 502, 503, 504}
SITE = "https://levelsgov.com"
# IndexNow's key is public by design: the same value is served at SITE/<key>.txt (public/<key>.txt).
INDEXNOW_KEY = "0ab949f6090ee4ddd335822bd3879741"


class OpmApiError(Exception):
    """OPM's API kept answering with a transient error; carries the request and the last response."""


class IndexNowError(Exception):
    """IndexNow refused the URL list; carries its status and answer."""


class LoadError(Exception):
    """DuckDB could not load a file into Postgres; carries the file and DuckDB's error."""


def log(msg: str) -> None:
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {msg}", flush=True)


def get_connection() -> "psycopg2.extensions.connection":
    dsn = os.environ.get("DATABASE_URL")
    return psycopg2.connect(dsn) if dsn else psycopg2.connect(port=5433, dbname="fedwork")


def get_with_retry(url: str, params: dict[str, str], timeout: int) -> requests.Response:
    """GET with backoff on network errors, 429 and 5xx; other HTTP errors raise at once."""
    for attempt in range(1, RETRIES + 1):
        try:
            resp = requests.get(url, params=params, timeout=timeout)
            if resp.status_code in TRANSIENT_STATUS:
                raise OpmApiError(f"GET {resp.url} -> {resp.status_code}: {resp.text[:300]}")
            resp.raise_for_status()
            return resp
        except (requests.ConnectionError, requests.Timeout, OpmApiError) as exc:
            if attempt == RETRIES:
                raise
            wait = 2**attempt
            log(f"Warning: attempt {attempt} of {RETRIES} failed ({exc}); retrying in {wait}s")
            time.sleep(wait)
    raise AssertionError("unreachable")


def generate_months(count: int) -> list[str]:
    """YYYYMM strings going back `count` months from today."""
    months: list[str] = []
    dt = datetime.now().replace(day=1)
    for _ in range(count):
        months.append(dt.strftime("%Y%m"))
        dt = (dt - timedelta(days=1)).replace(day=1)
    return months


def discover_files(datasets: list[str], months: list[str]) -> list[dict]:
    """Each dataset's current file per month in the window, newest month first."""
    found: list[dict] = []
    for dataset in datasets:
        for f in get_with_retry(f"{API_BASE}/{dataset}", {"current": "true"}, LIST_TIMEOUT).json():
            month = f"{f['year']}{f['month']}"
            if month in months:
                found.append({
                    "dataset": dataset,
                    "month": month,
                    "filename": f"{dataset}_{month}_{f['version']}",
                    "url": f"{API_BASE}/{dataset}/{f['year']}/{f['month']}/{f['version']}/download",
                })
    found.sort(key=lambda x: (x["dataset"], x["month"]), reverse=True)
    return found


def loaded_filenames() -> set[str]:
    with get_connection() as conn, conn.cursor() as cur:
        cur.execute("SELECT filename FROM data_imports WHERE status = 'complete'")
        return {row[0] for row in cur.fetchall()}


def table_columns(table: str) -> list[tuple[str, str]]:
    """The table's (column, type) pairs."""
    with get_connection() as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = %s",
            (table,),
        )
        return cur.fetchall()


def load_sql(item: dict, columns: list[tuple[str, str]], import_id: int) -> str:
    """One transaction: replace the rows of the last load of this file's month, insert the Parquet file's rows tagged
    with import_id, and complete the load's record. A monthly file also carries late actions dated in earlier months,
    so rows are replaced by the load that brought them (import_id), never by date; employment, a snapshot, replaces
    the table.

    INSERT ... BY NAME takes the file's columns the table has (COLUMNS with a lambda), each type group cast in one
    expression; table columns the file lacks (id, import_id) get their defaults. OPM writes REDACTED for a withheld
    value, which becomes NULL.
    """
    table, month = item["dataset"], item["month"]
    groups: dict[str, list[str]] = {}
    for name, data_type in columns:
        # id and import_id are the table's own; COLUMNS() that matches no file column is an error.
        if name not in ("id", "import_id", "employee_count"):
            groups.setdefault(DUCKDB_TYPE.get(data_type, "VARCHAR"), []).append(name)
    selects = [
        f"NULLIF(COLUMNS(c -> list_contains({names}, c)), 'REDACTED')"
        if duck_type == "VARCHAR"
        else f"CAST(NULLIF(NULLIF(COLUMNS(c -> list_contains({names}, c)), 'REDACTED'), '') AS {duck_type})"
        for duck_type, names in groups.items()
    ] + ["CAST(NULLIF(\"count\", 'REDACTED') AS INTEGER) AS employee_count", f"{import_id} AS import_id"]
    previous = (
        "dataset_type = 'employment'" if table == "employment" else f"dataset_type = '{table}' AND snapshot_month = '{month}'"
    )
    replace = (
        f"DELETE FROM pg.{table}"
        if table == "employment"
        else f"DELETE FROM pg.{table} WHERE import_id IN (SELECT id FROM pg.data_imports WHERE status = 'complete' AND {previous})"
    )
    return f"""
.bail on
-- Without .bail the CLI runs the statements after a failed INSERT, COMMIT included.
SET extension_directory = '{EXTENSION_DIRECTORY}';
INSTALL httpfs; LOAD httpfs; INSTALL postgres; LOAD postgres;
SET force_download = true; -- OPM's API answers GET, not HEAD
ATTACH '' AS pg (TYPE postgres); -- libpq reads the PG* variables, so no password is in this text
BEGIN TRANSACTION;
{replace};
INSERT INTO pg.{table} BY NAME SELECT {", ".join(selects)} FROM read_parquet('{item["url"]}');
UPDATE pg.data_imports SET status = 'superseded' WHERE status = 'complete' AND {previous};
UPDATE pg.data_imports SET status = 'complete', row_count = (SELECT count(*) FROM pg.{table} WHERE import_id = {import_id})
  WHERE id = {import_id};
COMMIT;
"""


def libpq_environment() -> dict[str, str]:
    """DATABASE_URL as libpq's PG* variables, which DuckDB's postgres extension reads."""
    u = urllib.parse.urlsplit(os.environ["DATABASE_URL"])
    return {
        **os.environ,
        "PGHOST": u.hostname or "localhost",
        "PGPORT": str(u.port or 5432),
        "PGUSER": urllib.parse.unquote(u.username or ""),
        "PGPASSWORD": urllib.parse.unquote(u.password or ""),
        "PGDATABASE": u.path.lstrip("/"),
    }


def record(sql: str, params: tuple) -> int:
    with get_connection() as conn, conn.cursor() as cur:
        cur.execute(sql, params)
        return cur.fetchone()[0] if cur.description else 0


def load(item: dict, columns: list[tuple[str, str]], env: dict[str, str]) -> None:
    """Load one file under a pending data_imports row, which the load completes or this marks as an error."""
    import_id = record(
        "INSERT INTO data_imports (dataset_type, filename, snapshot_month, status) VALUES (%s, %s, %s, 'pending') RETURNING id",
        (item["dataset"], item["filename"], item["month"]),
    )
    result = subprocess.run(["duckdb"], input=load_sql(item, columns, import_id), text=True, capture_output=True, env=env)
    if result.returncode != 0:
        record("UPDATE data_imports SET status = 'error' WHERE id = %s", (import_id,))
        raise LoadError(f"{item['filename']} ({item['url']}): {result.stderr.strip()}")


def revalidate_cache() -> None:
    """Ask the app to drop its cached stats and pages; a failure is reported, the load stands."""
    url = os.environ.get("REVALIDATE_URL", "http://localhost:3000/api/revalidate")
    resp = requests.post(url, json={"token": os.environ.get("REVALIDATE_TOKEN", "")}, timeout=30)
    if resp.status_code == 200:
        log("Cache revalidated.")
    else:
        log(f"Warning: cache revalidation at {url} answered {resp.status_code}: {resp.text[:200]}")


def submit_indexnow() -> int:
    """Send every sitemap URL to IndexNow, which shares them with Bing, Yandex, Seznam, Naver and Yep."""
    http = requests.Session()
    # urllib3 logs a warning on each retry.
    http.mount("https://", HTTPAdapter(max_retries=Retry(total=RETRIES, backoff_factor=2, status_forcelist=(500, 502, 503, 504), allowed_methods=None)))
    sitemap = http.get(f"{SITE}/sitemap.xml", timeout=LIST_TIMEOUT)
    sitemap.raise_for_status()
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    urls = [loc.text for loc in ET.fromstring(sitemap.content).findall("s:url/s:loc", ns) if loc.text]
    body = {"host": urllib.parse.urlsplit(SITE).hostname, "key": INDEXNOW_KEY, "keyLocation": f"{SITE}/{INDEXNOW_KEY}.txt", "urlList": urls[:10000]}
    resp = http.post("https://api.indexnow.org/indexnow", json=body, timeout=LIST_TIMEOUT)
    if resp.status_code not in (200, 202):
        raise IndexNowError(f"POST https://api.indexnow.org/indexnow ({len(urls)} URLs) -> {resp.status_code}: {resp.text[:300]}")
    return len(urls)


def main() -> None:
    parser = argparse.ArgumentParser(description="Daily OPM data sync: list, then load with DuckDB.")
    parser.add_argument("--dry-run", action="store_true", help="Show what would be loaded.")
    parser.add_argument("--months", type=int, default=3, help="How many months back to check (default: 3).")
    parser.add_argument("--dataset", choices=DATASETS, help="Sync only one dataset.")
    args = parser.parse_args()
    if args.months < 1:
        sys.exit("Error: --months must be a positive integer.")

    t0 = time.time()
    datasets = [args.dataset] if args.dataset else DATASETS
    months = generate_months(args.months)
    log(f"OPM sync: {', '.join(datasets)}, {months[-1]} to {months[0]}")

    available = discover_files(datasets, months)
    newest_employment = max((i["month"] for i in available if i["dataset"] == "employment"), default=None)
    # Employment is a snapshot: only its newest month, which replaces the table.
    available = [i for i in available if i["dataset"] != "employment" or i["month"] == newest_employment]
    done = loaded_filenames()
    to_load = [i for i in available if i["filename"] not in done]
    log(f"{len(available)} current file(s), {len(to_load)} to load.")
    if args.dry_run or not to_load:
        for item in to_load:
            print(f"  would load {item['filename']}")
        return

    env = libpq_environment()
    columns = {d: table_columns(d) for d in {i["dataset"] for i in to_load}}
    failed = 0
    for n, item in enumerate(to_load, 1):
        log(f"[{n}/{len(to_load)}] {item['filename']}")
        try:
            load(item, columns[item["dataset"]], env)
        except LoadError as exc:
            log(f"  FAILED: {exc}")
            failed += 1
    revalidate_cache()
    index_failed = False
    if failed < len(to_load):
        try:
            log(f"IndexNow: {submit_indexnow()} URLs submitted.")
        except (IndexNowError, requests.RequestException, ET.ParseError) as exc:
            log(f"IndexNow FAILED: {exc}")
            index_failed = True
    log(f"Done: {len(to_load) - failed} loaded, {failed} failed ({time.time() - t0:.0f}s).")
    if failed or index_failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
