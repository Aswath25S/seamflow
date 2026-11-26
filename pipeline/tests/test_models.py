from __future__ import annotations

import copy

from tic.model.market import market_model
from tic.model.pain import pain_type
from tic.model.questions import questions_for
from tic.model.score import ScoreInput, breakdown, platform_reach, proximity, reasons, total
from tic.seeds import load_seeds

A = load_seeds().assumptions
Q = load_seeds().questions
DEPTH = {"medical": "full", "machinery": "full", "management_systems": "count"}


def test_pain_thresholds() -> None:
    assert pain_type(5, "full", A) == "capacity"
    assert pain_type(6, "full", A) == "none"
    assert pain_type(20, "full", A) == "competition"
    assert pain_type(1, "count", A) == "none"


def test_proximity_and_reach() -> None:
    assert [proximity(c) for c in ("GB", "DE", "PL", "TR")] == [100, 80, 60, 40]
    assert platform_reach(1, 1) == 20
    assert platform_reach(3, 4) == 90
    assert platform_reach(5, 10) == 100


def _input(**kw) -> ScoreInput:
    base = dict(industry_ids=["medical"], industry_names=["Medical devices"], country="DE", country_name="Germany",
                size_band="M", size_basis="scope_breadth", n_product_types=4, n_capacity=1, n_competition=1,
                group_name="Example Group", group_checkers=3, group_industries=2, group_countries=3)
    return ScoreInput(**{**base, **kw})


def test_score_breakdown_follows_spec() -> None:
    f = breakdown(_input(), DEPTH, A["score_weights"])
    values = {x["factor"]: x["value"] for x in f}
    assert values == {"Industry fit": 100, "Size": 55, "Pain exposure": 50, "Platform reach": 60, "Proximity": 80}
    # 100*.25 + 55*.2 + 50*.2 + 60*.2 + 80*.15 = 70
    assert total(f) == 70
    assert {x["weight"] for x in f} == set(A["score_weights"].values())


def test_reasons_are_two_or_three_plain_sentences() -> None:
    s = _input(n_capacity=3, n_competition=1, country="PL", country_name="Poland")
    r = reasons(s, breakdown(s, DEPTH, A["score_weights"]), (3, 5, "Medical devices"))
    assert 2 <= len(r) <= 3
    assert all(x.endswith(".") for x in r)
    assert "Approved for 3 of the 5 tightest product types in medical devices, where checkers are scarce." in r


def test_questions() -> None:
    qs = questions_for({"capacity_pain": True, "legally_required": True}, "active implants", Q)
    assert len(qs) == 3 and qs[:2] == Q["always"]
    assert "active implants" in qs[2]
    qs = questions_for({"global_group": True, "legally_required": True}, None, Q)
    assert "standardising one platform" in qs[2]
    assert questions_for({}, None, Q) == Q["always"]


def _toy():
    industries = [
        {"id": "medical", "name": "Medical devices", "depth": "full", "nCheckers": 2},
        {"id": "other_regulated", "name": "Other", "depth": "full", "nCheckers": 1},
        {"id": "management_systems", "name": "MS", "depth": "count", "nCheckers": 10},
        {"id": "ai_assurance", "name": "AI", "depth": "next", "nCheckers": None},
    ]
    checkers = [
        {"industryIds": ["medical"], "sizeBand": "L", "parentGroupId": "g1"},
        {"industryIds": ["medical", "other_regulated"], "sizeBand": "S", "parentGroupId": "g1"},
    ]
    return industries, checkers


def test_market_model() -> None:
    industries, checkers = _toy()
    m = market_model(industries, checkers, A)
    med = next(r for r in m["byIndustry"] if r["id"] == "medical")["value"]
    assert med == {"low": (70 + 5) * 3000, "mid": (120 + 10) * 6000, "high": (200 + 20) * 12000}
    ms = next(r for r in m["byIndustry"] if r["id"] == "management_systems")["value"]
    assert ms["mid"] == 10 * 15 * 6000
    assert m["upside"]["mid"] == 10 * 6000
    assert m["core"]["mid"] == m["total"]["mid"] - m["upside"]["mid"]
    assert "ai_assurance" not in [r["id"] for r in m["byIndustry"]]
    assert m["sliceIndustries"] == ["management_systems", "medical"]  # 150 vs 130 experts
    assert m["slice3yr"]["mid"] == (130 * 6000 + 150 * 6000) * 0.10


def test_changing_assumptions_changes_output() -> None:
    industries, checkers = _toy()
    base = market_model(industries, checkers, A)
    for path in (("price_per_expert_per_year_eur", "mid"), ("realistic_share_3yr", "mid"), ("experts_per_checker", "L")):
        a2 = copy.deepcopy(A)
        if path[0] == "experts_per_checker":
            a2[path[0]][path[1]] = {k: v * 2 for k, v in a2[path[0]][path[1]].items()}
        else:
            a2[path[0]][path[1]] *= 2
        assert market_model(industries, checkers, a2) != base, path
