"""Builds src/data/gs-<year>.json from OPM's General Schedule salary tables for a year (XML): the base table and every
locality's annual table, grade by step, with each area's name and locality payment.

Sources: https://www.opm.gov/policy-data-oversight/pay-leave/salaries-wages/<year>/general-schedule/ (the list of
tables) and each table's XML under .../salary-tables/xml/<year>/<code>.xml.

Usage: python3 scripts/gs_pay_tables.py <year> <out.json>
"""

import json
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

OPM = "https://www.opm.gov"
INDEX = f"{OPM}/policy-data-oversight/pay-leave/salaries-wages/{{year}}/general-schedule/"
XML = f"{OPM}/policy-data-oversight/pay-leave/salaries-wages/salary-tables/xml/{{year}}/{{code}}.xml"
NS = {"p": "http://schemas.datacontract.org/2004/07/PayTables.Business"}
RETRIES = 4


class SalaryTableFormatError(Exception):
    """An OPM table no longer has the shape this script reads."""


def fetch(url: str) -> bytes:
    """GET with backoff on network errors and 5xx; other HTTP errors raise at once."""
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (levelsgov data script)"})
    for attempt in range(1, RETRIES + 1):
        try:
            with urllib.request.urlopen(request, timeout=30) as resp:
                return resp.read()
        except urllib.error.HTTPError as exc:
            if exc.code < 500 or attempt == RETRIES:
                raise
            print(f"Warning: GET {url} -> {exc.code}, attempt {attempt} of {RETRIES}", file=sys.stderr)
        except urllib.error.URLError as exc:
            if attempt == RETRIES:
                raise
            print(f"Warning: GET {url} failed ({exc.reason}), attempt {attempt} of {RETRIES}", file=sys.stderr)
        time.sleep(2**attempt)
    raise AssertionError("unreachable")


def table(year: int, code: str) -> dict:
    """One salary table: its description's area name and locality payment, and grade -> ten annual step rates."""
    url = XML.format(year=year, code=code)
    root = ET.fromstring(fetch(url))
    description = root.findtext("p:Description", default="", namespaces=NS)
    area = re.search(r"For the Locality Pay Area of (.+)|^(State of .+)$", description, re.M)
    pct = re.search(r"Locality Payment of ([\d.]+)%", description)
    rates: dict[str, list[int]] = {}
    for grade in root.iterfind("p:Grades/p:Grade", NS):
        steps = sorted(
            (int(s.findtext("p:Value", namespaces=NS)), int(s.findtext("p:Annual", namespaces=NS)))
            for s in grade.iterfind("p:Steps/p:Step", NS)
        )
        rates[str(int(grade.findtext("p:Value", namespaces=NS)))] = [annual for _, annual in steps]
    if len(rates) != 15 or any(len(r) != 10 for r in rates.values()):
        raise SalaryTableFormatError(f"{url}: expected 15 grades of 10 steps, found {len(rates)} grades")
    return {
        "code": code,
        "name": (area.group(1) or area.group(2)).strip() if area else code,
        "localityPct": float(pct.group(1)) if pct else 0.0,
        "rates": rates,
    }


def main(year: int, out: Path) -> None:
    source = INDEX.format(year=year)
    index = fetch(source).decode("utf-8", errors="replace")
    codes = sorted(set(re.findall(rf"salary-tables/xml/{year}/([A-Z]+)\.xml", index)) - {"GS"})
    if len(codes) < 40:
        raise SalaryTableFormatError(f"{source}: found {len(codes)} locality tables, expected over 40")
    result = {"year": year, "source": source, "base": table(year, "GS")["rates"], "localities": []}
    for code in codes:
        time.sleep(1)  # one request a second: OPM's site, not an API
        result["localities"].append(table(year, code))
    out.write_text(json.dumps(result, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(result['localities'])} localities -> {out}")


if __name__ == "__main__":
    main(int(sys.argv[1]), Path(sys.argv[2]))
