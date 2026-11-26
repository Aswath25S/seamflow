"""NANDO scope codes -> plain-English product types (SPEC 6.3.2).

A code matches a product type if it equals one of its `codes`, or starts with one of its
`prefixes` (after normalising case and whitespace). A product type only applies to rows from the
same industry. Unmatched codes are counted and logged, never guessed.
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass

from ..seeds import ProductTypeSeed, normalize_code


def _key(code: str) -> str:
    """Spacing/punctuation-insensitive form: 'MDA 0101', 'MDA0101' and 'mda-0101' all match."""
    return "".join(ch for ch in code.upper() if ch.isalnum())
from ..sources.nando import NandoRow


@dataclass(frozen=True)
class Unmapped:
    industry_id: str
    legislation_code: str
    code: str
    text: str
    n_rows: int


def match(code: str, industry_id: str, pts: list[ProductTypeSeed]) -> ProductTypeSeed | None:
    c = _key(code)
    if not c:
        return None
    for pt in pts:
        if pt.industry_id != industry_id:
            continue
        if c in {_key(x) for x in pt.codes}:
            return pt
    best: tuple[int, ProductTypeSeed] | None = None
    for pt in pts:
        if pt.industry_id != industry_id:
            continue
        for p in pt.prefixes:
            kp = _key(p)
            if c.startswith(kp) and (best is None or len(kp) > best[0]):
                best = (len(kp), pt)
    return best[1] if best else None


def assign(rows: list[NandoRow], industry_of: dict[str, str], pts: list[ProductTypeSeed]) -> tuple[dict[int, str], list[Unmapped]]:
    """Return {row index: product type id} and the unmapped codes."""
    out: dict[int, str] = {}
    misses: Counter[tuple[str, str, str]] = Counter()
    texts: dict[tuple[str, str, str], str] = {}
    for i, r in enumerate(rows):
        ind = industry_of.get(r.legislation_code)
        if ind is None:
            continue
        code = r.scope_code or r.scope_text
        pt = match(code, ind, pts)
        if pt is None:
            key = (ind, r.legislation_code, normalize_code(code))
            misses[key] += 1
            texts.setdefault(key, r.scope_text)
        else:
            out[i] = pt.id
    unmapped = [Unmapped(k[0], k[1], k[2], texts[k], n) for k, n in sorted(misses.items())]
    return out, unmapped
