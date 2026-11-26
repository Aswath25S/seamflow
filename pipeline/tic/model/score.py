"""Target score, 0-100 (SPEC 6.5). Every factor is stored; reasons come from the top factors."""

from __future__ import annotations

import math
from dataclasses import dataclass

from ..fmt import plural as _plural

SIZE_SCORE = {"XL": 100, "L": 80, "M": 55, "S": 30, "unknown": 45}
NEAR = {"DE", "FR", "NL", "IE"}
EU_EEA = {
    "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT",
    "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO",
}
SCORE_NOTE = "A starting point for prioritising, not a verdict. Seamflow's pipeline data would sharpen it in minutes."


def round_half_up(x: float) -> int:
    return int(math.floor(x + 0.5))


def industry_fit(industry_ids: list[str], depth_of: dict[str, str]) -> int:
    if "medical" in industry_ids:
        return 100
    if any(depth_of.get(i) == "full" for i in industry_ids):
        return 70
    if any(depth_of.get(i) == "count" for i in industry_ids):
        return 40
    return 0


def proximity(country: str) -> int:
    if country == "GB":
        return 100
    if country in NEAR:
        return 80
    if country in EU_EEA:
        return 60
    return 40


def platform_reach(n_industries: int, n_countries: int) -> int:
    return min(100, 20 + 20 * (n_industries - 1) + 10 * (n_countries - 1))


@dataclass(frozen=True)
class ScoreInput:
    industry_ids: list[str]
    industry_names: list[str]
    country: str
    country_name: str
    size_band: str
    size_basis: str
    n_product_types: int
    n_capacity: int
    n_competition: int
    group_name: str
    group_checkers: int
    group_industries: int
    group_countries: int


def breakdown(s: ScoreInput, depth_of: dict[str, str], weights: dict[str, float]) -> list[dict]:
    fit = industry_fit(s.industry_ids, depth_of)
    n_pain = s.n_capacity + s.n_competition
    pain = round_half_up(100 * n_pain / s.n_product_types) if s.n_product_types else 0
    reach = platform_reach(s.group_industries, s.group_countries)
    basis = "set by hand from public company pages" if s.size_basis == "manual" else "from how many product types it covers"
    return [
        {"factor": "Industry fit", "value": fit, "weight": weights["industry_fit"],
         "note": "Medical devices: Seamflow's lead industry" if fit == 100 else
                 "Another industry Seamflow lists" if fit == 70 else "Count-only industry"},
        {"factor": "Size", "value": SIZE_SCORE[s.size_band], "weight": weights["size"],
         "note": f"Size band {s.size_band} ({basis})" if s.size_band != "unknown" else "Size unknown; scored mid-range"},
        {"factor": "Pain exposure", "value": pain, "weight": weights["pain"],
         "note": f"{n_pain} of {s.n_product_types} product types in capacity or competition pain"},
        {"factor": "Platform reach", "value": reach, "weight": weights["platform_reach"],
         "note": f"Group spans {s.group_industries} {'industry' if s.group_industries == 1 else 'industries'} and "
                 f"{s.group_countries} {'country' if s.group_countries == 1 else 'countries'}"},
        {"factor": "Proximity", "value": proximity(s.country), "weight": weights["proximity"],
         "note": f"Based in {s.country_name}"},
    ]


def total(factors: list[dict]) -> int:
    return round_half_up(sum(f["value"] * f["weight"] for f in factors))




def reasons(s: ScoreInput, factors: list[dict], tightest_of_industry: tuple[int, int, str] | None,
            capacity_max: int = 5) -> list[str]:
    """2-3 plain sentences from the top-contributing factors.

    `tightest_of_industry` = (k approved, n capacity-pain product types in its main industry, industry name).
    """
    ranked = sorted(factors, key=lambda f: -(f["value"] * f["weight"]))
    out: list[str] = []
    for f in ranked:
        sentence = _sentence(f["factor"], s, tightest_of_industry, capacity_max)
        if sentence and sentence not in out:
            out.append(sentence)
        if len(out) == 3:
            break
    # Keep the third reason only if that factor contributes meaningfully.
    if len(out) == 3 and ranked[2]["value"] * ranked[2]["weight"] < 10:
        out = out[:2]
    return out


def _sentence(factor: str, s: ScoreInput, tight: tuple[int, int, str] | None, capacity_max: int) -> str | None:
    if factor == "Pain exposure":
        if tight and tight[0] > 0:
            k, n, ind = tight
            return f"Approved for {k} of the {n} tightest product types in {ind.lower()}, where checkers are scarce."
        if s.n_capacity:
            return f"Approved for {_plural(s.n_capacity, 'product type')} with {capacity_max} or fewer checkers, where queues build up."
        if s.n_competition:
            return (f"Works in {_plural(s.n_competition, 'crowded product type')}, where turnaround and "
                    "visibility decide renewals.")
        return f"Covers {_plural(s.n_product_types, 'product type')}; none is in capacity or competition pain."
    if factor == "Platform reach":
        if s.group_checkers > 1:
            return (f"Part of {s.group_name}: {_plural(s.group_checkers, 'checker')} across "
                    f"{_plural(s.group_countries, 'country', 'countries')} and "
                    f"{_plural(s.group_industries, 'industry', 'industries')}, so one platform decision covers them all.")
        if s.group_industries > 1:
            return f"Works across {s.group_industries} industries from one organisation."
        return None
    if factor == "Industry fit":
        if "medical" in s.industry_ids:
            return "Certifies medical devices, the first industry Seamflow lists."
        return f"Works in {s.industry_names[0].lower()}, an industry Seamflow lists."
    if factor == "Size":
        if s.size_band == "unknown":
            return None
        if s.size_basis == "manual":
            return f"Size band {s.size_band} from public company information: a large reviewer team."
        return f"Covers {_plural(s.n_product_types, 'product type')}, which suggests a broad technical team (size band {s.size_band})."
    if factor == "Proximity":
        if s.country == "GB":
            return "Based in the UK, close to Seamflow's London team."
        if s.country in NEAR:
            return f"Based in {s.country_name}, a short trip from London."
        return f"Based in {s.country_name}."
    return None
