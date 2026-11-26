"""Data checks (SPEC 15, M1-M5). Each check returns (name, ok, detail)."""

from __future__ import annotations

import gzip
import json
import random
import re
from pathlib import Path
from typing import Any

from .build import Dataset
from .config import WEB_DATA_DIR
from .export import csv_rows
from .model.market import market_model
from .seeds import Seeds
from .sources.nando import EMAIL, PHONE, NandoRow, counts_per_legislation

EXPECTED = {"2017/745": 51, "2017/746": 19}  # EU Council ST 16919/25 (DECISIONS R-05)
JSON_BUDGET = 1_500_000
GZIP_BUDGET = 300_000

Check = tuple[str, bool, str]


def is_range(r: Any) -> bool:
    return isinstance(r, dict) and set(r) == {"low", "mid", "high"} and r["low"] <= r["mid"] <= r["high"]


def legislation_table(rows: list[NandoRow], seeds: Seeds) -> list[tuple[str, str, str, int, str]]:
    counts = counts_per_legislation(rows)
    out = []
    for code, leg in seeds.legislations.items():
        n = counts.get(code, 0)
        exp = EXPECTED.get(code)
        note = "" if exp is None else (f"expected ≈ {exp}" + ("" if n == exp else f" (difference {n - exp:+d})"))
        out.append((leg.industry_id, leg.short, code, n, note))
    return out


def spot_check(ds: Dataset, n: int = 15, seed: int = 20261126) -> list[dict[str, str]]:
    rng = random.Random(seed)
    sample = rng.sample(ds.checkers, min(n, len(ds.checkers)))
    return [{"name": c["name"], "nb": c["nbNumber"] or "—", "country": c["country"],
             "industries": ", ".join(c["industryIds"]), "product_types": str(len(c["productTypeIds"])),
             "url": c["sourceUrl"]} for c in sample]


def dataset_checks(ds: Dataset, seeds: Seeds) -> list[Check]:
    out: list[Check] = []
    legs = [leg.code for ind in seeds.industries for leg in ind.legislations]
    out.append(("Every legislation maps to exactly one industry", len(legs) == len(set(legs)),
                f"{len(legs)} legislations"))
    out.append(("No rows from unmapped legislations", not ds.unknown_legislations, ", ".join(ds.unknown_legislations)))
    per_ind: dict[str, int] = {}
    for p in ds.product_types:
        per_ind[p["industryId"]] = per_ind.get(p["industryId"], 0) + 1
    out.append(("At most 12 product types per industry", all(v <= 12 for v in per_ind.values()), str(per_ind)))
    n_unmapped = sum(u.n_rows for u in ds.unmapped)
    out.append(("Unmapped scope codes logged", True, f"{len(ds.unmapped)} distinct codes, {n_unmapped} rows"))
    bad = [c["id"] for c in ds.checkers if not c["scoreBreakdown"] or len(c["scoreReasons"]) < 2
           or len(c["firstCallQuestions"]) < 2]
    out.append(("Every checker has a breakdown, ≥ 2 reasons and ≥ 2 questions", not bad, ", ".join(bad[:10])))
    out.append(("Scores are 0-100", all(0 <= c["targetScore"] <= 100 for c in ds.checkers), ""))
    ranges_ok = all(is_range(g["platformDealEur"]) for g in ds.groups) and all(
        i["marketEstimateEur"] is None or is_range(i["marketEstimateEur"]) for i in ds.industries)
    out.append(("Every estimate carries a range", ranges_ok, ""))
    nexts = [i["id"] for i in ds.industries if i["depth"] == "next" and i["marketEstimateEur"] is not None]
    out.append(("NEXT STEP industries have no market number", not nexts, ", ".join(nexts)))
    # Market recomputed from the exported shapes equals the one used for the page.
    again = market_model(ds.industries, ds.checkers, ds.assumptions)
    out.append(("Market model is reproducible from the exported data", again == ds.market, ""))
    return out


def file_checks(out_dir: Path = WEB_DATA_DIR) -> list[Check]:
    out: list[Check] = []
    files = sorted(out_dir.glob("*.json"))
    raw = b"".join(f.read_bytes() for f in files)
    total = len(raw)
    gz = sum(len(gzip.compress(f.read_bytes(), 9)) for f in files)
    out.append(("JSON size within budget (< 1.5 MB, gzipped < 300 KB)", total < JSON_BUDGET and gz < GZIP_BUDGET,
                f"{total / 1000:.0f} KB raw, {gz / 1000:.0f} KB gzipped"))
    mocks = [f.name for f in files if json.loads(f.read_text(encoding="utf-8")).get("_mock")]
    out.append(("No mock data left", not mocks, ", ".join(mocks)))
    text = "\n".join(f.read_text(encoding="utf-8") for f in [*files, out_dir / "tic_market_map.csv"] if f.exists())
    emails = sorted(set(EMAIL.findall(text)))
    out.append(("No email addresses in the data", not emails, ", ".join(emails[:5])))
    phones = sorted({m.group(0) for m in PHONE.finditer(text)})
    out.append(("No phone numbers in the data", not phones, ", ".join(phones[:5])))
    return out


def csv_matches_json(ds: Dataset, out_dir: Path = WEB_DATA_DIR) -> Check:
    import csv
    path = out_dir / "tic_market_map.csv"
    if not path.exists():
        return ("CSV matches the JSON", False, "no CSV")
    with path.open(encoding="utf-8", newline="") as f:
        got = list(csv.DictReader(f))
    want = [{k: str(v) for k, v in r.items()} for r in csv_rows(ds)]
    ok = got == want and {r["checker_id"] for r in got} == {c["id"] for c in ds.checkers}
    return ("CSV matches the JSON", ok, f"{len(got)} rows, {len({r['checker_id'] for r in got})} checkers")


_CUSTOMER = re.compile(r"\b(customer|client) of seamflow\b|\bseamflow customer", re.I)


def copy_checks(ds: Dataset) -> list[Check]:
    text = json.dumps([ds.findings, ds.charts, [c["scoreReasons"] for c in ds.checkers]], ensure_ascii=False)
    return [("No text implies an organisation is a Seamflow customer", not _CUSTOMER.search(text), "")]
