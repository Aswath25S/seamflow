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
    assert all(pt.codes or pt.prefixes for pt in seeds.product_types)
