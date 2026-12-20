"""Builds src/data/anthropic-exposure.json: Anthropic's job exposure scores for each OPM occupational series.

Sources, downloaded by hand:
- EEOC's Federal Sector Occupation Cross-Classification Table (OPM series to 2018 SOC), the HTML page at
  https://www.eeoc.gov/federal-sector/management-directive/eeoc-federal-sector-occupation-cross-classification-table
- Anthropic Economic Index (CC-BY), https://huggingface.co/datasets/Anthropic/EconomicIndex:
  labor_market_impacts/2026_12/job_exposure.csv (observed exposure, 0-1, by 2018 SOC) and
  robot_exposure/robot_exposure_occupations.csv (robot exposure index, 0-3, by O*NET-SOC)

Usage: python3 scripts/anthropic_exposure.py <eeoc.html> <job_exposure.csv> <robot_exposure_occupations.csv> <out.json>
"""

import csv
from html.parser import HTMLParser
import json
import re
import sys
from pathlib import Path
from statistics import mean


class CrosswalkFormatError(Exception):
    """The EEOC page no longer has the table this script reads."""


class _TableRows(HTMLParser):
    """Each table row's cell texts, in order (the standard library's HTML parser works by subclassing)."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.rows: list[list[str]] = []
        self.cell: list[str] | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "tr":
            self.rows.append([])
        elif tag in ("td", "th"):
            self.cell = []

    def handle_endtag(self, tag: str) -> None:
        if tag in ("td", "th") and self.cell is not None and self.rows:
            self.rows[-1].append(" ".join("".join(self.cell).split()))
            self.cell = None

    def handle_data(self, data: str) -> None:
        if self.cell is not None:
            self.cell.append(data)


def crosswalk(page: str) -> dict[str, str]:
    parser = _TableRows()
    parser.feed(page)
    parser.close()
    rows = [(cells[0], cells[4].rstrip("#").strip()) for cells in parser.rows if len(cells) >= 5 and re.fullmatch(r"\d{4}", cells[0])]
    if len(rows) < 500:
        raise CrosswalkFormatError(f"found {len(rows)} OPM series rows, expected over 500")
    return dict(rows)


def soc_prefix(code: str) -> str:
    """The prefix every detailed SOC code under `code` starts with: X and Y are wildcards, trailing zeros mean a group."""
    wild = re.search(r"[XY]", code)
    if wild:
        return code[: wild.start()]
    if code.endswith("-0000"):
        return code[:3]
    if code.endswith("000"):
        return code[:4]
    if code.endswith("0"):
        return code[:6]
    return code


def read_scores(path: Path, code_column: str, value_column: str) -> dict[str, list[float]]:
    scores: dict[str, list[float]] = {}
    with path.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            scores.setdefault(row[code_column][:7], []).append(float(row[value_column]))
    return scores


def read_titles(path: Path) -> dict[str, str]:
    with path.open(newline="", encoding="utf-8") as f:
        return {row["occ_code"]: row["title"] for row in csv.DictReader(f)}


def matched_mean(prefix: str, scores: dict[str, list[float]]) -> tuple[float, int] | None:
    values = [mean(v) for code, v in scores.items() if code.startswith(prefix)]
    return (round(mean(values), 4), len(values)) if values else None


def score(prefix: str, scores: dict[str, list[float]]) -> tuple[float, int, bool] | None:
    """The mean over the SOC codes under `prefix`, and whether it is that one detailed code's own score.
    A detailed code the file lacks falls back to its broad occupation (its first six characters)."""
    hit = matched_mean(prefix, scores)
    if hit is not None:
        return (*hit, len(prefix) == 7)
    if len(prefix) == 7:
        group = matched_mean(prefix[:6], scores)
        return (*group, False) if group is not None else None
    return None


def main(eeoc_html: Path, job_exposure: Path, robot_exposure: Path, out: Path) -> None:
    series_soc = crosswalk(eeoc_html.read_text(encoding="utf-8", errors="replace"))
    observed = read_scores(job_exposure, "occ_code", "observed_exposure")
    robot = read_scores(robot_exposure, "onetsoc_code", "robot_exposure_index")
    titles = read_titles(job_exposure)
    result = {}
    for series, soc in sorted(series_soc.items()):
        prefix = soc_prefix(soc)
        obs = score(prefix, observed)
        rob = score(prefix, robot)
        if obs is None and rob is None:
            continue
        exact = (obs or rob)[2]
        result[series] = {
            "soc": soc,
            "socTitle": titles.get(prefix) if exact else None,
            "socCount": (obs or rob)[1],
            "observed": obs[0] if obs else None,
            "robot": rob[0] if rob else None,
        }
    out.write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8")
    print(f"{len(result)} of {len(series_soc)} OPM series scored -> {out}")


if __name__ == "__main__":
    main(*(Path(a) for a in sys.argv[1:5]))
