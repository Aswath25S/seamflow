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
