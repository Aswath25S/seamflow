"""Three charts Seamflow could publish (SPEC 6.9)."""

from __future__ import annotations

from typing import Any


def _fmt_pct(x: float) -> str:
    return f"{round(x * 100)}%"


def build_charts(industries: list[dict], product_types: list[dict], groups: list[dict], n_checkers: int,
                 source: dict[str, str], snapshot: str, cap_max: int = 5, comp_min: int = 20) -> dict[str, Any]:
    base = {"source": source["label"], "sourceUrl": source["url"], "snapshotDate": snapshot}

    per_ind = sorted(
        ({"industryId": i["id"], "name": i["name"], "n": i["nCheckers"]} for i in industries
         if i["depth"] == "full" and i["nCheckers"]),
        key=lambda r: (-r["n"], r["industryId"]),
    )
    if len(per_ind) >= 2:
        take1 = (f"{per_ind[0]['name']} has the most approved checkers ({per_ind[0]['n']}), "
                 f"{per_ind[-1]['name'].lower()} the fewest ({per_ind[-1]['n']}).")
    elif per_ind:
        take1 = f"{per_ind[0]['name']}: {per_ind[0]['n']} approved checkers."
    else:
        take1 = "No checker data yet."

    strip = [{"productTypeId": p["id"], "name": p["name"], "industryId": p["industryId"],
              "nCheckers": p["nCheckers"], "painType": p["painType"]} for p in product_types]
    n_cap = sum(1 for p in product_types if p["painType"] == "capacity")
    n_comp = sum(1 for p in product_types if p["painType"] == "competition")
    take2 = (f"{n_cap} product {'type has' if n_cap == 1 else 'types have'} {cap_max} or fewer approved checkers; "
             f"{n_comp} {'has' if n_comp == 1 else 'have'} {comp_min} or more.")

    top = sorted(groups, key=lambda g: (-g["nCheckers"], g["id"]))[:10]
    rows, cum = [], 0.0
    for g in top:
        share = g["nCheckers"] / n_checkers if n_checkers else 0.0
        cum += share
        rows.append({"groupId": g["id"], "name": g["name"], "nCheckers": g["nCheckers"], "share": share,
                     "cumulativeShare": cum})
    take3 = (f"The 10 largest groups hold {_fmt_pct(cum)} of all approved checker organisations."
             if rows else "No group data yet.")

    return {
        "checkersPerIndustry": {**base, "title": "Approved checkers per industry", "takeaway": take1, "rows": per_ind},
        "painStrip": {**base, "title": "Capacity vs competition pain by product type", "takeaway": take2, "rows": strip},
        "concentration": {**base, "title": "How concentrated the market is", "takeaway": take3, "rows": rows},
    }
