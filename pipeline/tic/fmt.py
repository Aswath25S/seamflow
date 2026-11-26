"""Number formatting that matches web/src/lib/format.ts, for copy written by the pipeline."""

from __future__ import annotations


def eur(n: float | None) -> str:
    if n is None:
        return "—"
    a = abs(n)
    div, unit = (1e9, "B") if a >= 1e9 else (1e6, "M") if a >= 1e6 else (1e3, "k") if a >= 1e3 else (1, "")
    v = n / div
    digits = 0 if abs(v) >= 100 or div == 1 else 1
    s = f"{v:.{digits}f}"
    if s.endswith(".0"):
        s = s[:-2]
    return f"€{s}{unit}"


def eur_range(r: dict | None) -> str:
    return "—" if not r else f"{eur(r['low'])}–{eur(r['high'])}"


def plural(n: int, word: str, plural_word: str | None = None) -> str:
    return f"{n:,} {word if n == 1 else (plural_word or word + 's')}"
