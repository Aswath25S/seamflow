"""Typed loaders for data/seed/*. Plain data classes; validation happens here once."""

from __future__ import annotations

import csv
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

from .config import SEED_DIR

DEPTHS = {"full", "count", "next"}
LEGAL = {"yes", "no", "mixed", "emerging"}
CHECKER_TYPES = {"global_group", "regional", "specialist"}
SIZE_BANDS = ("S", "M", "L", "XL", "unknown")


@dataclass(frozen=True)
class Legislation:
    code: str
    short: str
    name: str
    industry_id: str
    nando_legislation_id: int | None = None
    note: str = ""  # shown next to findings about this law (e.g. not yet in application)


@dataclass(frozen=True)
class IndustrySeed:
    id: str
    name: str
    plain_description: str
    sub_sectors: list[str]
    legally_required: str
    depth: str
    source: str
    legislations: list[Legislation] = field(default_factory=list)
    next_step: dict[str, str] | None = None
    upcoming_rules: list[dict[str, Any]] = field(default_factory=list)


@dataclass(frozen=True)
class ProductTypeSeed:
    id: str
    industry_id: str
    name: str
    legal_basis: str
    codes: list[str]
    prefixes: list[str]
    patterns: list[str] = field(default_factory=list)  # case-insensitive regexes on the scope text
    legislations: list[str] = field(default_factory=list)  # if set, only lines from these laws
    unless_any_of: list[str] = field(default_factory=list)  # dropped from a checker that has any of these
    short_name: str = ""  # optional plain short form for headlines (feedback F-021)


@dataclass(frozen=True)
class GroupRule:
    name_pattern: str
    parent_group: str
    checker_type: str | None


@dataclass(frozen=True)
class SizeOverride:
    parent_group: str
    size_band: str
    basis_url: str
    note: str


@dataclass(frozen=True)
class Seeds:
    industries: list[IndustrySeed]
    product_types: list[ProductTypeSeed]
    ignore_scope: list[dict[str, Any]]
    group_rules: list[GroupRule]
    size_overrides: list[SizeOverride]
    assumptions: dict[str, Any]
    questions: dict[str, Any]
    findings: list[dict[str, str]]
    open_questions: list[dict[str, str]]
    posts: list[dict[str, Any]]
    accreditation: dict[str, Any]
    scope_fallback: dict[str, str] = field(default_factory=dict)  # legislation -> product type id

    @property
    def legislations(self) -> dict[str, Legislation]:
        return {leg.code: leg for ind in self.industries for leg in ind.legislations}

    def industry(self, industry_id: str) -> IndustrySeed:
        for ind in self.industries:
            if ind.id == industry_id:
                return ind
        raise KeyError(industry_id)


def normalize_code(code: str) -> str:
    """'mda 0101 ' -> 'MDA 0101'. Collapses whitespace, uppercases."""
    return " ".join(code.upper().split())


def _yaml(path: Path) -> Any:
    with path.open(encoding="utf-8") as f:
        return yaml.safe_load(f)


def _csv(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8", newline="") as f:
        return [{k: (v or "").strip() for k, v in row.items()} for row in csv.DictReader(f)]


def load_industries(path: Path) -> list[IndustrySeed]:
    out: list[IndustrySeed] = []
    seen_codes: dict[str, str] = {}
    for raw in _yaml(path)["industries"]:
        if raw["depth"] not in DEPTHS:
            raise ValueError(f"{raw['id']}: bad depth {raw['depth']!r}")
        if str(raw["legally_required"]) not in LEGAL:
            raise ValueError(f"{raw['id']}: bad legally_required {raw['legally_required']!r}")
        legs = []
        for leg in raw.get("legislations") or []:
            if leg["code"] in seen_codes:
                raise ValueError(f"Legislation {leg['code']} maps to two industries: {seen_codes[leg['code']]} and {raw['id']}")
            seen_codes[leg["code"]] = raw["id"]
            legs.append(Legislation(leg["code"], leg["short"], leg["name"], raw["id"], leg.get("nando_legislation_id"),
                                    leg.get("note", "")))
        out.append(
            IndustrySeed(
                id=raw["id"], name=raw["name"], plain_description=raw["plain_description"],
                sub_sectors=list(raw["sub_sectors"]), legally_required=str(raw["legally_required"]),
                depth=raw["depth"], source=raw["source"], legislations=legs,
                next_step=raw.get("next_step"), upcoming_rules=list(raw.get("upcoming_rules") or []),
            )
        )
    return out


def load_ignore_scope(path: Path) -> list[dict[str, Any]]:
    """Scope lines that are not product families (skills, processes, headings). Excluded on purpose."""
    out = []
    for raw in _yaml(path).get("ignore") or []:
        out.append({"legislations": list(raw.get("legislations") or []),
                    "prefixes": [normalize_code(p) for p in raw.get("prefixes") or []],
                    "patterns": list(raw.get("patterns") or []), "why": raw.get("why", "")})
    return out


def load_scope_fallback(path: Path, pts: list[ProductTypeSeed]) -> dict[str, str]:
    """Law -> product type used when a checker holds the law but none of its lines map (all ignored)."""
    by_id = {pt.id: pt for pt in pts}
    out: dict[str, str] = {}
    for raw in _yaml(path).get("fallbacks") or []:
        leg, pt = raw["legislation"], raw["product_type"]
        if pt not in by_id or (by_id[pt].legislations and leg not in by_id[pt].legislations):
            raise ValueError(f"fallback {leg} -> {pt}: unknown product type or not scoped to that law")
        out[leg] = pt
    return out


def _valid_regex(p: str) -> str:
    import re

    re.compile(p)  # fail loudly on a typo in the seed file
    return p


def load_product_types(path: Path, industries: list[IndustrySeed]) -> list[ProductTypeSeed]:
    ids = {i.id for i in industries}
    out: list[ProductTypeSeed] = []
    per_industry: dict[str, int] = {}
    seen: set[str] = set()
    for raw in _yaml(path).get("product_types") or []:
        if raw["industry_id"] not in ids:
            raise ValueError(f"Product type {raw['id']}: unknown industry {raw['industry_id']}")
        if raw["id"] in seen:
            raise ValueError(f"Duplicate product type id {raw['id']}")
        seen.add(raw["id"])
        per_industry[raw["industry_id"]] = per_industry.get(raw["industry_id"], 0) + 1
        out.append(
            ProductTypeSeed(
                id=raw["id"], industry_id=raw["industry_id"], name=raw["name"], legal_basis=raw["legal_basis"],
                codes=[normalize_code(c) for c in raw.get("codes") or []],
                prefixes=[normalize_code(c) for c in raw.get("prefixes") or []],
                patterns=[_valid_regex(p) for p in raw.get("patterns") or []],
                legislations=list(raw.get("legislations") or []),
                unless_any_of=list(raw.get("unless_any_of") or []),
                short_name=str(raw.get("short_name") or ""),
            )
        )
    bad = [(pt.id, u) for pt in out for u in pt.unless_any_of if u not in seen]
    if bad:
        raise ValueError(f"unless_any_of names unknown product types: {bad}")
    too_many = {k: v for k, v in per_industry.items() if v > 12}
    if too_many:
        raise ValueError(f"More than 12 product types in: {too_many} (SPEC 6.3.2)")
    return out


def load_group_rules(path: Path) -> list[GroupRule]:
    rules = []
    for row in _csv(path):
        ct = row.get("checker_type") or None
        if ct and ct not in CHECKER_TYPES:
            raise ValueError(f"parent_groups.csv: bad checker_type {ct!r}")
        rules.append(GroupRule(row["name_pattern"], row["parent_group"], ct))
    return rules


def load_size_overrides(path: Path) -> list[SizeOverride]:
    out = []
    for row in _csv(path):
        if row["size_band"] not in SIZE_BANDS:
            raise ValueError(f"size_overrides.csv: bad size_band {row['size_band']!r}")
        if not row.get("basis_url"):
            raise ValueError(f"size_overrides.csv: {row['parent_group']} needs a basis_url")
        out.append(SizeOverride(row["parent_group"], row["size_band"], row["basis_url"], row.get("note", "")))
    return out


def validate_assumptions(a: dict[str, Any]) -> None:
    for band in SIZE_BANDS:
        r = a["experts_per_checker"][band]
        if not r["low"] <= r["mid"] <= r["high"]:
            raise ValueError(f"experts_per_checker.{band}: low <= mid <= high")
    for k in ("price_per_expert_per_year_eur", "realistic_share_3yr"):
        r = a[k]
        if not r["low"] <= r["mid"] <= r["high"]:
            raise ValueError(f"{k}: low <= mid <= high")
    w = a["score_weights"]
    if abs(sum(w.values()) - 1.0) > 1e-9:
        raise ValueError(f"score_weights must sum to 1 (got {sum(w.values())})")


def load_seeds(seed_dir: Path = SEED_DIR) -> Seeds:
    industries = load_industries(seed_dir / "industry_map.yaml")
    assumptions = _yaml(seed_dir / "assumptions.yaml")
    validate_assumptions(assumptions)
    pts = load_product_types(seed_dir / "product_type_map.yaml", industries)
    return Seeds(
        industries=industries,
        product_types=pts,
        scope_fallback=load_scope_fallback(seed_dir / "product_type_map.yaml", pts),
        ignore_scope=load_ignore_scope(seed_dir / "product_type_map.yaml"),
        group_rules=load_group_rules(seed_dir / "parent_groups.csv"),
        size_overrides=load_size_overrides(seed_dir / "size_overrides.csv"),
        assumptions=assumptions,
        questions=_yaml(seed_dir / "first_call_questions.yaml"),
        findings=list((_yaml(seed_dir / "findings.yaml") or {}).get("findings") or []),
        open_questions=list(_yaml(seed_dir / "open_questions.yaml") or []),
        posts=list((_yaml(seed_dir / "seamflow_context.yaml") or {}).get("posts") or []),
        accreditation=(_yaml(seed_dir / "accreditation_counts.yaml") or {}).get("industries") or {},
    )
