from __future__ import annotations

import pytest

from tic.sources.nando import NandoRow, counts_per_legislation, read_rows, write_rows

BASE = dict(body_ref="NB 0123", body_name="Example Body", nb_number="0123", country="DE",
            legislation_code="2017/745", scope_code="MDA 0101", scope_text="x",
            source_url="https://example.org/r", accessed="2026-11-26")


def test_valid_row() -> None:
    r = NandoRow(**BASE)
    assert r.nb_number == "0123" and r.country == "DE"


@pytest.mark.parametrize("field,value", [
    ("body_name", "Contact jane@example.org"),
    ("scope_text", "Call +49 89 1234 5678"),
    ("nb_number", "12"),
    ("country", "Germany"),
    ("accessed", "26/11/2026"),
    ("source_url", "http://insecure"),
])
def test_rejects_bad_rows(field: str, value: str) -> None:
    with pytest.raises(ValueError):
        NandoRow(**{**BASE, field: value})


def test_normalises_nb_and_country() -> None:
    r = NandoRow(**{**BASE, "nb_number": "NB 0123", "country": "el"})
    assert r.nb_number == "0123" and r.country == "GR"


def test_roundtrip_dedupes(tmp_path) -> None:
    rows = [NandoRow(**BASE), NandoRow(**BASE), NandoRow(**{**BASE, "scope_code": "MDA 0102"})]
    path = tmp_path / "clean.csv"
    write_rows(rows, path)
    back = read_rows(path)
    assert len(back) == 2
    assert counts_per_legislation(back) == {"2017/745": 1}


def test_missing_file_is_empty(tmp_path) -> None:
    assert read_rows(tmp_path / "nope.csv") == []


def test_split_item_and_country() -> None:
    from tic.sources.nando import country_code, split_item

    assert split_item("MDA 0101 Active implantable devices") == ("MDA 0101", "Active implantable devices")
    assert split_item("IVT 2011 Packaging") == ("IVT 2011", "Packaging")
    assert split_item("Lifts") == ("", "Lifts")
    assert country_code("Türkiye") == "TR" and country_code("Czech Republic") == "CZ" and country_code("Germany") == "DE"
    assert country_code("United States (MRA)") == "US" and country_code("Canada (CETA)") == "CA"


def test_rows_from_browser_cache(tmp_path) -> None:
    import json

    from tic.sources.nando import rows_from_browser_cache

    (tmp_path / "bodies_35.json").write_text(json.dumps({"legislation": {"id": "35", "name": "Regulation (EU) 2017/746 on IVD"},
                                                         "total": 2, "bodies": [{"orgRef": "EPOS_1", "types": ["NB"]},
                                                                                    {"orgRef": "EPOS_2", "types": ["RTPO"]}]}))
    (tmp_path / "scope_X.json").write_text(json.dumps({
        "accessed": "2026-11-26", "orgRef": "EPOS_1", "nb": "0051", "name": "Example Body", "country": "Italy",
        "listUrl": "https://example.org/list",
        "notifications": [{"legislation": "Regulation (EU) 2017/746 on IVD", "url": "https://example.org/n/1",
                           "items": ["IVR 0301 Cancer markers", "IVT 2011 Packaging"]},
                          {"legislation": "Something we don't track", "url": None, "items": ["x"]}]}))
    rows, totals = rows_from_browser_cache(tmp_path, ["2017/746", "2017/745"])
    assert totals == {"2017/746": {"nando_rows": 2, "organisations": 2, "notified_bodies": 1}}
    assert [(r.body_ref, r.country, r.scope_code) for r in rows] == [("NB 0051", "IT", "IVR 0301"), ("NB 0051", "IT", "IVT 2011")]


def test_nb_number_taken_from_any_law_where_the_body_is_an_nb(tmp_path) -> None:
    """A body listed first as RTPO (no number) under one law keeps the NB number from another law's list."""
    import json

    from tic.sources.nando import rows_from_browser_cache

    (tmp_path / "bodies_1.json").write_text(json.dumps({"legislation": {"id": "1", "name": "2014/68/EU Pressure equipment"},
                                                        "total": 1, "bodies": [{"orgRef": "EPOS_9", "nb": None, "types": ["RTPO"]}]}))
    (tmp_path / "bodies_2.json").write_text(json.dumps({"legislation": {"id": "2", "name": "2010/35/EU Transportable pressure equipment"},
                                                        "total": 1, "bodies": [{"orgRef": "EPOS_9", "nb": "2106", "types": ["NB"]}]}))
    (tmp_path / "scope_EPOS_9.json").write_text(json.dumps({
        "accessed": "2026-11-26", "orgRef": "EPOS_9", "nb": None, "name": "Example Body", "country": "Slovenia",
        "listUrl": "https://example.org/list",
        "notifications": [{"legislation": "2010/35/EU Transportable pressure equipment", "url": "https://example.org/n/2", "items": ["Tanks"]},
                          {"legislation": "2014/68/EU Pressure equipment", "url": "https://example.org/n/3", "items": ["Pressure equipment"]}]}))
    rows, _ = rows_from_browser_cache(tmp_path, ["2014/68/EU", "2010/35/EU"])
    assert [(r.body_ref, r.nb_number, r.legislation_code) for r in rows] == [("NB 2106", "2106", "2010/35/EU")]


def test_completeness_check_flags_a_missing_medical_table() -> None:
    from tic.checks import completeness_check
    from tic.sources.nando import NandoRow

    base = dict(body_name="Example Body", nb_number="0001", country="DE", legislation_code="2017/745",
                source_url="https://example.org/n/1", accessed="2026-11-26")
    full = [NandoRow(body_ref="NB 0001", scope_code="MDA 0101", scope_text="x", **base),
            NandoRow(body_ref="NB 0001", scope_code="MDS 1005", scope_text="y", **base)]
    half = [NandoRow(body_ref="NB 0002", scope_code="MDT 2001", scope_text="z", **{**base, "nb_number": "0002"})]
    assert completeness_check(full)[1] is True
    ok, detail = completeness_check(full + half)[1:]
    assert ok is False and "NB 0002 2017/745" in detail


def test_spot_check_keeps_ticks() -> None:
    from tic.checks import spot_check_markdown, ticked_names

    items = [{"name": n, "nb": "0001", "country": "DE", "industries": "x", "product_types": "1",
              "product_type_names": ["T"], "laws": {"2014/32/EU": "https://example.org/n/1"}} for n in ("A Body", "B Body")]
    first = spot_check_markdown(items, "2026-11-26").replace("## 1. [ ] A Body", "## 1. [x] A Body")
    again = spot_check_markdown(items, "2026-11-27", ticked_names(first))
    assert "## 1. [x] A Body" in again and "## 2. [ ] B Body" in again


def test_scope_tables_check_flags_sub_contracting_rows(tmp_path) -> None:
    import json

    from tic.checks import scope_tables_check

    n = {"legislation": "Regulation (EU) 2016/425 PPE", "url": "https://example.org/n/1",
         "items": ["Equipment providing head protection", "EU type-examination"]}
    (tmp_path / "scope_A.json").write_text(json.dumps({"nb": "0001", "notifications": [n]}))
    assert scope_tables_check(tmp_path)[1] is False
    (tmp_path / "scope_A.json").write_text(json.dumps({"nb": "0001", "notifications": [{**n, "itemTables": True}]}))
    assert scope_tables_check(tmp_path)[1] is True
