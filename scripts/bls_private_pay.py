"""Private-sector median annual pay for each SOC occupation that a federal job series maps to.

Source: BLS Occupational Employment and Wage Statistics (OEWS), national, private ownership only, annual median
wage: series OE U N 0000000 000001 <SOC> 13, through the BLS Public Data API v1 (no key; 25 queries a day of up to
25 series each). BLS's terms: cite the retrieval date, and say "BLS.gov cannot vouch for the data or analyses derived
from these data after the data have been retrieved from BLS.gov."

Usage: python3 scripts/bls_private_pay.py src/data/anthropic-exposure.json src/data/private-pay.json
Run it once a year, after BLS publishes the May estimates (each spring).
"""

import datetime
import json
import logging
import pathlib
import sys

import requests
from requests.adapters import HTTPAdapter
from urllib3.util import Retry

API = "https://api.bls.gov/publicAPI/v1/timeseries/data/"
BATCH = 25
DISCLAIMER = (
    "BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved "
    "from BLS.gov."
)


class BlsApiError(Exception):
    """BLS answered, but not with the data asked for."""


def session() -> requests.Session:
    # urllib3 logs a warning on each retry.
    retry = Retry(total=4, backoff_factor=2, status_forcelist=(429, 500, 502, 503, 504), allowed_methods=None)
    s = requests.Session()
    s.mount("https://", HTTPAdapter(max_retries=retry))
    return s


def series_id(soc: str) -> str:
    return f"OEUN0000000000001{soc.replace('-', '')}13"


def fetch(http: requests.Session, socs: list[str]) -> dict[str, dict[str, object]]:
    ids = {series_id(s): s for s in socs}
    resp = http.post(API, json={"seriesid": list(ids)}, timeout=60)
    resp.raise_for_status()
    body = resp.json()
    if body.get("status") != "REQUEST_SUCCEEDED":
        raise BlsApiError(f"POST {API} {list(ids)[:3]}… -> {body.get('status')}: {body.get('message')}")
    found: dict[str, dict[str, object]] = {}
    for series in body["Results"]["series"]:
        annual = [d for d in series["data"] if d["period"] == "A01"]
        if not annual:
            continue
        latest = max(annual, key=lambda d: d["year"])
        notes = "; ".join(f["text"] for f in latest.get("footnotes", []) if f.get("text"))
        value = latest["value"].replace(",", "")
        found[ids[series["seriesID"]]] = {
            "median": int(float(value)) if value.replace(".", "", 1).isdigit() else None,
            "year": latest["year"],
            **({"note": notes} if notes else {}),
        }
    return found


def main() -> None:
    logging.basicConfig(level=logging.WARNING)
    exposure_path, out_path = map(pathlib.Path, sys.argv[1:3])
    exposure = json.loads(exposure_path.read_text())
    socs = sorted({v["soc"] for v in exposure.values() if v.get("soc") and "X" not in v["soc"]})
    http = session()
    by_soc: dict[str, dict[str, object]] = {}
    for i in range(0, len(socs), BATCH):
        by_soc.update(fetch(http, socs[i : i + BATCH]))
    years = sorted({str(v["year"]) for v in by_soc.values()})
    out = {
        "source": "BLS Occupational Employment and Wage Statistics, national, private ownership only, annual median wage",
        "year": years[-1] if years else None,
        "retrieved": datetime.date.today().isoformat(),
        "disclaimer": DISCLAIMER,
        "bySoc": {soc: {k: v for k, v in row.items() if k != "year"} for soc, row in sorted(by_soc.items())},
    }
    out_path.write_text(json.dumps(out, indent=1) + "\n")
    priced = sum(1 for v in by_soc.values() if v["median"] is not None)
    print(f"{priced} of {len(socs)} SOC codes priced ({', '.join(years)}) -> {out_path}")


if __name__ == "__main__":
    main()
