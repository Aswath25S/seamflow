"""M6 trust pass: recompute every hero and stat number from the exported files and compare.

Reads only web/public/data (what the site ships), recomputes each figure independently from the
record-level files, and returns rows of (item, shown, recomputed, ok).
"""

from __future__ import annotations

import csv
import json
import re
from pathlib import Path

from .config import WEB_DATA_DIR
from .fmt import eur, eur_range
from .model.market import market_model


def _load(out_dir: Path, name: str):
    return json.loads((out_dir / name).read_text(encoding="utf-8"))["data"]


def verify(out_dir: Path = WEB_DATA_DIR) -> list[tuple[str, str, str, bool]]:
    meta = _load(out_dir, "meta.json")
    inds = _load(out_dir, "industries.json")
    pts = _load(out_dir, "product_types.json")
    cs = _load(out_dir, "checkers.json")
    gs = _load(out_dir, "groups.json")
    a = _load(out_dir, "assumptions.json")
    findings = _load(out_dir, "findings.json")
    rows: list[tuple[str, str, str, bool]] = []

    def row(item: str, shown, recomputed) -> None:
        rows.append((item, str(shown), str(recomputed), str(shown) == str(recomputed)))

    # Key numbers strip
    row("Approved checkers", meta["counts"]["checkers"], len({c["id"] for c in cs}))
    row("Product types", meta["counts"]["productTypes"], len({p for c in cs for p in c["productTypeIds"]}))
    row("Parent groups", meta["counts"]["groups"], len({c["parentGroupId"] for c in cs}))
    row("Industries with counts", meta["counts"]["industries"],
        sum(1 for i in inds if i["depth"] != "next" and i["nCheckers"] is not None))
    m = market_model(inds, cs, a)
    row("Market estimate (mid)", eur(sum(i["marketEstimateEur"]["mid"] for i in inds if i["marketEstimateEur"])), eur(m["total"]["mid"]))
    row("Market estimate (range)", eur_range({k: sum(i["marketEstimateEur"][k] for i in inds if i["marketEstimateEur"]) for k in ("low", "mid", "high")}),
        eur_range(m["total"]))

    # Per industry
    for i in inds:
        if i["depth"] == "full" and i["nCheckers"] is not None:
            row(f"{i['name']}: checkers", i["nCheckers"], sum(1 for c in cs if i["id"] in c["industryIds"]))
            row(f"{i['name']}: groups", i["nGroups"], len({c["parentGroupId"] for c in cs if i["id"] in c["industryIds"]}))
    # Product types and pain
    for p in pts:
        n = sum(1 for c in cs if p["id"] in c["productTypeIds"])
        if p["nCheckers"] != n:
            row(f"{p['name']}: checkers", p["nCheckers"], n)
    capmax, compmin = a["capacity_pain_max_checkers"], a["competition_pain_min_checkers"]
    row("Product types in capacity pain", sum(1 for p in pts if p["painType"] == "capacity"),
        sum(1 for p in pts if p["nCheckers"] <= capmax and next(i for i in inds if i["id"] == p["industryId"])["depth"] == "full"))
    row("Product types in competition pain", sum(1 for p in pts if p["painType"] == "competition"),
        sum(1 for p in pts if p["nCheckers"] >= compmin and next(i for i in inds if i["id"] == p["industryId"])["depth"] == "full"))
    # Platform deals
    row("Groups spanning 3+ industries", sum(1 for g in gs if len(g["industryIds"]) >= 3),
        sum(1 for gid in {c["parentGroupId"] for c in cs}
            if len({i for c in cs if c["parentGroupId"] == gid for i in c["industryIds"]}) >= 3))
    row("Groups in 5+ countries", sum(1 for g in gs if len(g["countries"]) >= 5),
        sum(1 for gid in {c["parentGroupId"] for c in cs}
            if len({c["country"] for c in cs if c["parentGroupId"] == gid}) >= 5))
    # Hero findings: every number in a headline must appear in the recomputed facts
    for f in findings:
        nums = re.findall(r"\d[\d,]*", f["headline"])
        target = f["deepLink"]
        facts: set[str] = set()
        pid = re.search(r"product=([\w]+)", target)
        gid = re.search(r"group=([\w]+)", target)
        iid = re.search(r"industry=([\w]+)", target)
        if pid:
            facts.add(str(sum(1 for c in cs if pid.group(1) in c["productTypeIds"])))
        if gid:
            g_cs = [c for c in cs if c["parentGroupId"] == gid.group(1)]
            facts |= {str(len(g_cs)), str(len({c["country"] for c in g_cs}))}
        if iid and not pid:
            v = next(r["value"] for r in m["byIndustry"] if r["id"] == iid.group(1))
            facts |= set(re.findall(r"\d[\d,]*", eur(v["mid"])))
        rows.append((f"Finding: {f['eyebrow']}", f["headline"], ", ".join(sorted(facts)),
                     all(n.replace(",", "") in {x.replace(",", "") for x in facts} for n in nums)))
    # CSV rows match checkers
    with (out_dir / "tic_market_map.csv").open(encoding="utf-8", newline="") as fh:
        ids = {r["checker_id"] for r in csv.DictReader(fh)}
    row("CSV checkers", len(ids), len(cs))
    row("Snapshot date", meta["snapshotDate"], max(s["accessed"] for s in meta["sources"] if s["label"].startswith("NANDO")))
    return rows
