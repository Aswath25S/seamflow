from __future__ import annotations

import dataclasses
from pathlib import Path

import pytest

from tic.seeds import GroupRule, ProductTypeSeed, Seeds, load_seeds
from tic.sources import nando

FIX = Path(__file__).parent / "fixtures"

PTS = [
    ProductTypeSeed("med_active_implants", "medical", "Active implants", "MDR", ["MDA 0101"], []),
    ProductTypeSeed("med_nonactive", "medical", "Non-active devices", "MDR", [], ["MDN"]),
    ProductTypeSeed("ivd_high_risk", "medical", "High-risk lab tests", "IVDR", ["IVR 0101"], []),
    ProductTypeSeed("mach_annex_iv", "machinery", "High-risk machines", "Machinery", ["MACH-ANNEX-IV"], []),
    ProductTypeSeed("en_pressure", "energy", "Pressure equipment", "PED", [], ["PED"]),
]


@pytest.fixture
def seeds() -> Seeds:
    base = load_seeds()
    a = {**base.assumptions, "capacity_pain_max_checkers": 1, "competition_pain_min_checkers": 4}
    return dataclasses.replace(
        base,
        product_types=PTS,
        ignore_scope=[],
        group_rules=[GroupRule("Alpha Testing", "Alpha Group", None)],
        size_overrides=[],
        findings=[],
        assumptions=a,
    )


@pytest.fixture
def rows() -> list[nando.NandoRow]:
    return nando.read_rows(FIX / "nando_rows.csv")
