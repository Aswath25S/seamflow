"""Parent groups and checker types (SPEC 6.3.3, 6.3.4).

Group matching order: exact pattern (case-insensitive: the pattern equals the name, or appears in
it as whole words), then fuzzy (rapidfuzz token_set_ratio >= 90), else the checker is its own group.
"""

from __future__ import annotations

import re
import unicodedata

from rapidfuzz import fuzz

from ..seeds import GroupRule

FUZZY_MIN = 90


def slug(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")[:60] or "x"


def _norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii").lower()
    return " ".join(re.sub(r"[^a-z0-9]+", " ", s).split())


def match_group(name: str, rules: list[GroupRule]) -> tuple[GroupRule | None, str]:
    """Return (rule, how) where how is 'exact', 'fuzzy' or 'own'."""
    n = _norm(name)
    for r in rules:
        p = _norm(r.name_pattern)
        if p and (p == n or re.search(rf"(^| ){re.escape(p)}( |$)", n)):
            return r, "exact"
    best: tuple[float, GroupRule] | None = None
    for r in rules:
        score = fuzz.token_set_ratio(_norm(r.name_pattern), n)
        if score >= FUZZY_MIN and (best is None or score > best[0]):
            best = (score, r)
    if best:
        return best[1], "fuzzy"
    return None, "own"


def checker_type(n_countries: int, n_industries: int, seed_type: str | None) -> str:
    """Seed override wins. >= 5 countries -> global_group; 2-4 -> regional; 1 -> specialist.

    SPEC defines specialist as 1 country AND 1 industry; 1 country with 2+ industries fits no
    rule, so it is also `specialist`, the smallest claim of reach (DECISIONS D-06).
    """
    if seed_type:
        return seed_type
    if n_countries >= 5:
        return "global_group"
    if n_countries >= 2:
        return "regional"
    return "specialist"
