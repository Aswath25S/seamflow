from __future__ import annotations

import json
from pathlib import Path

from tic import checks
from tic.build import build
from tic.export import write_market_reference, write_web
from tic.sources.uk_register import UkBody

PARITY = Path(__file__).parent / "fixtures" / "parity"


def test_build_end_to_end(rows, seeds) -> None:
    ds = build(rows, seeds)
    assert ds.snapshot == "2026-11-22"
    assert ds.meta["counts"]["checkers"] == 6
    ids = [c["id"] for c in ds.checkers]
    assert ids == sorted(ids) and ids[0] == "nb_0001"

    alpha = [c for c in ds.checkers if c["parentGroupId"] == "grp_alpha_group"]
    assert len(alpha) == 2 and all(c["checkerType"] == "regional" for c in alpha)
    assert [g.name for g in ds.group_review] == ["Alpha Group"]

    pts = {p["id"]: p for p in ds.product_types}
    assert pts["en_pressure"]["nCheckers"] == 4 and pts["en_pressure"]["painType"] == "competition"
    assert pts["med_active_implants"]["painType"] == "capacity"
    assert len(ds.unmapped) == 1

    med = next(i for i in ds.industries if i["id"] == "medical")
    assert med["nCheckers"] == 3 and med["depth"] == "full" and med["marketEstimateEur"]
    ms = next(i for i in ds.industries if i["id"] == "management_systems")
    assert ms["nCheckers"] is None and ms["marketEstimateEur"] is None  # nothing entered yet: "—"
    auto = next(i for i in ds.industries if i["id"] == "automotive")
    assert auto["nextStep"]["dataNeeded"] and auto["marketEstimateEur"] is None

    for c in ds.checkers:
        assert len(c["scoreReasons"]) >= 2 and len(c["firstCallQuestions"]) >= 2
        assert c["ukApproved"] == "unknown"
    assert len(ds.findings) == 4
    assert all(ok for _, ok, _ in checks.dataset_checks(ds, seeds) + checks.copy_checks(ds))


def test_uk_lens_matches_by_group_and_industry(rows, seeds) -> None:
    uk = [UkBody("alpha-uk", "Alpha Testing UK Ltd", "9999", "United Kingdom", "Approved body",
                 "Medical devices", "https://example.org/uk", "2026-11-26")]
    ds = build(rows, seeds, uk)
    by_id = {c["id"]: c for c in ds.checkers}
    assert by_id["nb_0001"]["ukApproved"] is True   # Alpha Group, medical
    assert by_id["nb_0003"]["ukApproved"] is False  # no UK body in its group
    assert any(s["label"].startswith("UK Market") for s in ds.meta["sources"])


def test_export_and_file_checks(rows, seeds, tmp_path) -> None:
    ds = build(rows, seeds)
    write_web(ds, tmp_path)
    assert all(ok for _, ok, _ in checks.file_checks(tmp_path)), checks.file_checks(tmp_path)
    assert checks.csv_matches_json(ds, tmp_path)[1]
    meta = json.loads((tmp_path / "meta.json").read_text())
    assert "_mock" not in meta and meta["data"]["buildCostUsd"] == 0


def test_writes_parity_fixture_for_vitest(rows, seeds) -> None:
    """web/src/lib/market.parity.test.ts runs market.ts on these files and expects identical output."""
    ds = build(rows, seeds)
    PARITY.mkdir(parents=True, exist_ok=True)
    for name, data in (("industries.json", ds.industries), ("checkers.json", ds.checkers),
                       ("assumptions.json", ds.assumptions)):
        (PARITY / name).write_text(json.dumps({"data": data}, indent=1) + "\n", encoding="utf-8")
    write_market_reference(ds, PARITY / "market_python.json")


def test_verify_table_all_ok(rows, seeds, tmp_path) -> None:
    from tic.verify import verify

    ds = build(rows, seeds)
    write_web(ds, tmp_path)
    out = verify(tmp_path)
    assert out and all(ok for *_, ok in out), [r for r in out if not r[3]]


def test_scope_fallback_when_every_line_is_excluded(seeds) -> None:
    """A law whose only lines are excluded gets the law's fallback type; a law with no lines gets none."""
    from dataclasses import replace

    from tic.build import build
    from tic.sources.nando import NandoRow

    pt = seeds.product_types[0]
    leg = next(l.code for i in seeds.industries for l in i.legislations if i.id == pt.industry_id)
    base = dict(body_ref="EPOS_1", body_name="Example Body", nb_number="9991", country="DE",
                legislation_code=leg, source_url="https://example.org/n/1", accessed="2026-11-26")
    rows = [NandoRow(**base, scope_code="", scope_text="ALL"),
            NandoRow(**{**base, "body_ref": "EPOS_2", "nb_number": "9992"}, scope_code="", scope_text="")]
    s = replace(seeds, ignore_scope=[{"legislations": [], "prefixes": [], "patterns": ["^all$"], "why": ""}],
                scope_fallback={leg: pt.id})
    ds = build(rows, s)
    by_nb = {c["nbNumber"]: c for c in ds.checkers}
    assert by_nb["9991"]["productTypeIds"] == [pt.id]
    assert by_nb["9992"]["productTypeIds"] == []
