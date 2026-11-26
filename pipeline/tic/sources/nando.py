"""NANDO notifications: one row per body × legislation × scope item.

How rows are collected is decision D-01 (docs/DECISIONS.md). Until the builder picks an automated
method, rows come from `data/seed/nando_manual.csv` (SPEC rule 4 fallback: the builder enters the
data by hand from the public NANDO pages). Whatever the method, rows pass through `NandoRow`,
which rejects personal data (SPEC rule 5), and land in `data/clean/nando_notifications.csv`.
"""

from __future__ import annotations

import csv
import re
from pathlib import Path

from pydantic import BaseModel, field_validator

FIELDS = ["body_ref", "body_name", "nb_number", "country", "legislation_code", "scope_code",
          "scope_text", "source_url", "accessed"]

EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
PHONE = re.compile(r"(\+\d[\d\s()./-]{7,}\d)|(\b\d{3,4}[\s./-]\d{3,4}[\s./-]\d{3,4}\b)")

# NANDO country names that differ from what a reader expects -> ISO-2.
EXTRA_COUNTRIES = {"UK": "GB", "EL": "GR"}


class NandoRow(BaseModel):
    body_ref: str
    body_name: str
    nb_number: str | None = None
    country: str
    legislation_code: str
    scope_code: str = ""
    scope_text: str = ""
    source_url: str
    accessed: str

    @field_validator("*", mode="before")
    @classmethod
    def _strip(cls, v: object) -> object:
        return v.strip() if isinstance(v, str) else v

    @field_validator("body_name", "scope_text", "scope_code", "body_ref")
    @classmethod
    def _no_personal_data(cls, v: str) -> str:
        if EMAIL.search(v) or PHONE.search(v):
            raise ValueError("looks like an email or phone number; organisation data only (SPEC rule 5)")
        return v

    @field_validator("nb_number", mode="before")
    @classmethod
    def _nb(cls, v: object) -> str | None:
        if v in (None, ""):
            return None
        s = str(v).strip().upper().removeprefix("NB").strip()
        if not re.fullmatch(r"\d{4}", s):
            raise ValueError(f"NB number must be 4 digits, got {v!r}")
        return s

    @field_validator("country")
    @classmethod
    def _country(cls, v: str) -> str:
        v = EXTRA_COUNTRIES.get(v.upper(), v.upper())
        if not re.fullmatch(r"[A-Z]{2}", v):
            raise ValueError(f"country must be ISO-2, got {v!r}")
        return v

    @field_validator("accessed")
    @classmethod
    def _date(cls, v: str) -> str:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", v):
            raise ValueError(f"accessed must be YYYY-MM-DD, got {v!r}")
        return v

    @field_validator("source_url")
    @classmethod
    def _url(cls, v: str) -> str:
        if not v.startswith("https://"):
            raise ValueError("source_url must be an https URL of the public record")
        return v


def read_rows(path: Path) -> list[NandoRow]:
    if not path.exists():
        return []
    rows: list[NandoRow] = []
    with path.open(encoding="utf-8", newline="") as f:
        for i, raw in enumerate(csv.DictReader(f), start=2):
            try:
                rows.append(NandoRow(**{k: raw.get(k) or "" for k in FIELDS}))
            except ValueError as e:
                raise ValueError(f"{path.name} line {i}: {e}") from e
    return rows


def write_rows(rows: list[NandoRow], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    unique = {tuple(r.model_dump().values()): r for r in rows}
    ordered = sorted(unique.values(), key=lambda r: (r.body_ref, r.legislation_code, r.scope_code, r.scope_text))
    with path.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        for r in ordered:
            d = r.model_dump()
            d["nb_number"] = d["nb_number"] or ""
            w.writerow(d)


def counts_per_legislation(rows: list[NandoRow]) -> dict[str, int]:
    bodies: dict[str, set[str]] = {}
    for r in rows:
        bodies.setdefault(r.legislation_code, set()).add(r.body_ref)
    return {k: len(v) for k, v in sorted(bodies.items())}
