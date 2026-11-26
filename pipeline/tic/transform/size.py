"""Size bands (SPEC 6.3.5). Manual override for the group, else scope breadth, else unknown."""

from __future__ import annotations


def band_from_breadth(n_product_types: int) -> str:
    if n_product_types >= 15:
        return "L"
    if n_product_types >= 6:
        return "M"
    if n_product_types >= 1:
        return "S"
    return "unknown"


def size_for(n_product_types: int, override: str | None) -> tuple[str, str]:
    """Return (size_band, size_basis)."""
    if override:
        return override, "manual"
    return band_from_breadth(n_product_types), "scope_breadth"
