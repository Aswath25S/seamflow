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
