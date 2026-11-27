from __future__ import annotations

from tic.seeds import GroupRule, load_seeds, normalize_code
from tic.transform.groups import checker_type, match_group
from tic.transform.product_types import assign, match
from tic.transform.size import size_for

from .conftest import PTS


def test_every_legislation_maps_to_one_industry() -> None:
    seeds = load_seeds()
    codes = [leg.code for ind in seeds.industries for leg in ind.legislations]
    assert len(codes) == len(set(codes)) == 19  # SPEC 3 lists 19 (machinery has both the Directive and the Regulation)


def test_normalize_code() -> None:
    assert normalize_code("  mda   0101 ") == "MDA 0101"


def test_product_type_exact_and_prefix() -> None:
    assert match("mda 0101", "medical", PTS).id == "med_active_implants"
    assert match("MDN 1102", "medical", PTS).id == "med_nonactive"
    assert match("MDN 1102", "energy", PTS) is None  # industry-scoped
    assert match("XYZ", "medical", PTS) is None


def test_unmapped_codes_are_counted(rows, seeds) -> None:
    industry_of = {leg: ind.id for ind in seeds.industries for leg in [l.code for l in ind.legislations]}
    mapped, unmapped = assign(rows, industry_of, PTS)
    assert len(mapped) == len(rows) - 1
    assert [(u.code, u.n_rows) for u in unmapped] == [("IVZZ 9999", 1)]


def test_group_matching_order() -> None:
    rules = [GroupRule("TÜV Example", "TÜV Example Group", "global_group"), GroupRule("Acme", "Acme Group", None)]
    assert match_group("TÜV Example Industrie Service GmbH", rules)[1] == "exact"
    assert match_group("Acme", rules)[0].parent_group == "Acme Group"
    assert match_group("Acmee", rules)[1] in ("fuzzy", "own")
    assert match_group("Unrelated Body", rules) == (None, "own")
    assert match_group("Acme Verification Services", rules)[1] == "exact"


def test_fuzzy_needs_every_pattern_word() -> None:
    rules = [GroupRule("XY Verification Services", "XY Group", "global_group")]
    assert match_group("Other Verification Services (Ireland) Ltd", rules) == (None, "own")
    assert match_group("XY Verificaton Services Inc.", rules)[1] == "fuzzy"


def test_checker_type_rules() -> None:
    assert checker_type(5, 1, None) == "global_group"
    assert checker_type(3, 1, None) == "regional"
    assert checker_type(1, 1, None) == "specialist"
    assert checker_type(1, 3, None) == "specialist"  # D-06
    assert checker_type(1, 1, "global_group") == "global_group"  # seed wins


def test_size_bands() -> None:
    assert size_for(15, None) == ("L", "scope_breadth")
    assert size_for(6, None) == ("M", "scope_breadth")
    assert size_for(1, None) == ("S", "scope_breadth")
    assert size_for(0, None) == ("unknown", "scope_breadth")
    assert size_for(2, "XL") == ("XL", "manual")


def test_matching_ignores_spacing_and_punctuation() -> None:
    assert match("MDA0101", "medical", PTS).id == "med_active_implants"
    assert match("mdn-1102", "medical", PTS).id == "med_nonactive"


def test_seed_product_type_map_loads() -> None:
    seeds = load_seeds()
    fallback_only = set(seeds.scope_fallback.values())
    assert all(pt.codes or pt.prefixes or pt.patterns or pt.id in fallback_only for pt in seeds.product_types)
    assert seeds.scope_fallback["2014/68/EU"] == "en_pressure_equipment"
    pts = {pt.id: pt for pt in seeds.product_types}
    # sub-lines carry their heading (D-40), so gas vs dust comes from it
    assert match("", "electrical", seeds.product_types, "Group II gas non-electrical: - Protective systems", "2014/34/EU").id == "elec_atex_gas"
    assert match("", "electrical", seeds.product_types, "Group II dust electrical: - Category 2 equipment", "2014/34/EU").id == "elec_atex_dust"
    assert match("", "electrical", seeds.product_types, "- Category M1 equipment", "2014/34/EU").id == "elec_atex_mining"
    assert "elec_atex_unstated" not in pts
    # a Group II category line with no heading on the page is not guessed
    from tic.transform.product_types import ignored
    assert ignored("", "- Category 2 equipment", "2014/34/EU", seeds.ignore_scope)
    assert not ignored("", "Group II gas electrical: - Components", "2014/34/EU", seeds.ignore_scope)
    # pattern-based types are limited to their own law, so keywords can't leak across laws
    assert all(pt.legislations for pt in seeds.product_types if pt.patterns)


def test_patterns_and_ignore() -> None:
    from tic.seeds import ProductTypeSeed
    from tic.transform.product_types import ignored

    pts = [ProductTypeSeed("mach_wood", "machinery", "Woodworking machines", "Machinery", [], [], [r"\bsaws?\b", "planing"]),
           ProductTypeSeed("mach_other", "machinery", "Other machines", "Machinery", [], [], [r"."])]
    assert match("", "machinery", pts, "1.1. Circular saws (single- or multi-blade)").id == "mach_wood"
    assert match("", "machinery", pts, "10. Injection moulding").id == "mach_other"  # order: first pattern wins
    rules = [{"legislations": ["2017/745"], "prefixes": ["MDT"], "patterns": [], "why": "process"}]
    assert ignored("MDT 2001", "Devices manufactured using metal processing", "2017/745", rules)
    assert not ignored("MDT 2001", "x", "2017/746", rules)
    assert not ignored("MDA 0101", "x", "2017/745", rules)
