"""Market size (SPEC 6.7). Mirrors web/src/lib/market.ts exactly: same arithmetic, same order.

A Range is a dict {low, mid, high}. All sums run in the order the checkers are exported, so the
browser and Python add the same floats in the same order.
"""

from __future__ import annotations

from typing import Any, Iterable

Range = dict[str, float]
CORE_EXCLUDED = {"other_regulated", "ai_assurance"}
UPSIDE_INDUSTRY = "other_regulated"
ZERO: Range = {"low": 0, "mid": 0, "high": 0}


def add(a: Range, b: Range) -> Range:
    return {"low": a["low"] + b["low"], "mid": a["mid"] + b["mid"], "high": a["high"] + b["high"]}


def mul(a: Range, b: Range) -> Range:
    return {"low": a["low"] * b["low"], "mid": a["mid"] * b["mid"], "high": a["high"] * b["high"]}


def scale(a: Range, k: float) -> Range:
    return {"low": a["low"] * k, "mid": a["mid"] * k, "high": a["high"] * k}


def industry_value(ind: dict[str, Any], checkers: Iterable[dict[str, Any]], a: dict[str, Any]) -> Range | None:
    if ind["depth"] == "next":
        return None
    if ind["depth"] == "count":
        if ind["nCheckers"] is None:
            return None
        return mul(scale(a["experts_per_checker"]["unknown"], ind["nCheckers"]), a["price_per_expert_per_year_eur"])
    experts = ZERO
    for c in checkers:
        if ind["id"] in c["industryIds"]:
            experts = add(experts, a["experts_per_checker"][c["sizeBand"]])
    return mul(experts, a["price_per_expert_per_year_eur"])


def platform_deal(group_id: str, checkers: Iterable[dict[str, Any]], a: dict[str, Any]) -> Range:
    experts = ZERO
    for c in checkers:
        if c["parentGroupId"] == group_id:
            experts = add(experts, a["experts_per_checker"][c["sizeBand"]])
    return mul(experts, a["price_per_expert_per_year_eur"])


def market_model(industries: list[dict[str, Any]], checkers: list[dict[str, Any]], a: dict[str, Any]) -> dict[str, Any]:
    by_industry = []
    for ind in industries:
        v = industry_value(ind, checkers, a)
        if v is not None:
            by_industry.append({"id": ind["id"], "name": ind["name"], "value": v})
    total, core, upside = ZERO, ZERO, ZERO
    for row in by_industry:
        total = add(total, row["value"])
        if row["id"] not in CORE_EXCLUDED:
            core = add(core, row["value"])
        if row["id"] == UPSIDE_INDUSTRY:
            upside = add(upside, row["value"])
    top = sorted(by_industry, key=lambda r: (-r["value"]["mid"], r["id"]))[:2]
    top_sum = ZERO
    for row in top:
        top_sum = add(top_sum, row["value"])
    return {
        "byIndustry": by_industry,
        "total": total,
        "core": core,
        "upside": upside,
        "slice3yr": mul(top_sum, a["realistic_share_3yr"]),
        "sliceIndustries": [r["id"] for r in top],
    }
