"""Legislation -> industry (SPEC 6.3.1)."""

from __future__ import annotations

from ..seeds import Seeds
from ..sources.nando import NandoRow


def industry_for(rows: list[NandoRow], seeds: Seeds) -> tuple[dict[str, str], list[str]]:
    """Map each legislation code seen in the rows to its industry. Returns (map, unknown codes)."""
    legs = seeds.legislations
    mapping: dict[str, str] = {}
    unknown: set[str] = set()
    for r in rows:
        leg = legs.get(r.legislation_code)
        if leg is None:
            unknown.add(r.legislation_code)
        else:
            mapping[r.legislation_code] = leg.industry_id
    return mapping, sorted(unknown)
