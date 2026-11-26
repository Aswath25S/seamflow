"""COUNT ONLY industries from data/seed/accreditation_counts.yaml (entered by hand; D-02)."""

from __future__ import annotations

from typing import Any


def industry_counts(accreditation: dict[str, Any], industry_id: str) -> tuple[int | None, list[dict[str, Any]], dict[str, Any] | None]:
    """Return (distinct bodies or None, breakdown rows with known n, source or None)."""
    entry = accreditation.get(industry_id) or {}
    breakdown = [
        {"country": r["country"], "scheme": r["scheme"], "n": int(r["n"])}
        for r in entry.get("by_scheme") or []
        if r.get("n") is not None
    ]
    src = entry.get("source")
    source = src if src and src.get("accessed") else None
    distinct = entry.get("distinct_bodies")
    return (int(distinct) if distinct is not None else None), breakdown, source
