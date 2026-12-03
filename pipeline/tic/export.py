"""Write the dataset to web/public/data (SPEC 5) and builder details to about.json (SPEC 14)."""

from __future__ import annotations

import csv
import io
import json
from pathlib import Path
from typing import Any

from .build import Dataset
from .config import CLEAN_DIR, WEB_CONTENT_DIR, WEB_DATA_DIR, Builder

CSV_FIELDS = [
    "checker_id", "checker_name", "nb_number", "country", "parent_group_id", "parent_group", "checker_type",
    "industry_ids", "product_type_id", "product_type", "industry_id", "legal_basis", "pain_type",
    "legally_required", "uk_approved", "size_band", "size_basis", "target_score", "score_reasons",
    "source_url", "snapshot_date",
]


def _dump(data: Any) -> str:
    return json.dumps({"data": data}, ensure_ascii=False, separators=(",", ":")) + "\n"


def csv_rows(ds: Dataset) -> list[dict[str, Any]]:
    pts = {p["id"]: p for p in ds.product_types}
    groups = {g["id"]: g for g in ds.groups}
    out = []
    for c in ds.checkers:
        base = {
            "checker_id": c["id"], "checker_name": c["name"], "nb_number": c["nbNumber"] or "",
            "country": c["country"], "parent_group_id": c["parentGroupId"], "parent_group": groups[c["parentGroupId"]]["name"],
            "checker_type": c["checkerType"], "industry_ids": ";".join(c["industryIds"]),
            "legally_required": str(c["legallyRequired"]).lower(), "uk_approved": str(c["ukApproved"]).lower(),
            "size_band": c["sizeBand"], "size_basis": c["sizeBasis"], "target_score": c["targetScore"],
            "score_reasons": " | ".join(c["scoreReasons"]),
            "source_url": c["sourceUrl"], "snapshot_date": ds.snapshot,
        }
        ids = c["productTypeIds"] or [None]
        for pid in ids:
            p = pts.get(pid) if pid else None
            out.append({**base, "product_type_id": pid or "", "product_type": p["name"] if p else "",
                        "industry_id": p["industryId"] if p else "", "legal_basis": p["legalBasis"] if p else "",
                        "pain_type": p["painType"] if p else ""})
    return out


def csv_text(ds: Dataset) -> str:
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=CSV_FIELDS, lineterminator="\n")
    w.writeheader()
    w.writerows(csv_rows(ds))
    return buf.getvalue()


def write_web(ds: Dataset, out_dir: Path = WEB_DATA_DIR) -> dict[str, int]:
    out_dir.mkdir(parents=True, exist_ok=True)
    files = {
        "meta.json": ds.meta,
        # Only industries with data reach the site (builder decision F-018, DECISIONS D-45): COUNT ONLY
        # industries without an entered count and NEXT STEP industries are left out.
        "industries.json": [i for i in ds.industries if i["depth"] != "next" and i["nCheckers"] is not None],
        "product_types.json": ds.product_types,
        "checkers.json": ds.checkers,
        "groups.json": ds.groups,
        "assumptions.json": ds.assumptions,
        "findings.json": ds.findings,
        "charts.json": ds.charts,
        "open_questions.json": ds.open_questions,
    }
    sizes = {}
    for name, data in files.items():
        text = _dump(data)
        (out_dir / name).write_text(text, encoding="utf-8")
        sizes[name] = len(text.encode("utf-8"))
    csv_body = csv_text(ds)
    (out_dir / "tic_market_map.csv").write_text(csv_body, encoding="utf-8")
    sizes["tic_market_map.csv"] = len(csv_body.encode("utf-8"))
    return sizes


def write_market_reference(ds: Dataset, path: Path = CLEAN_DIR / "market_python.json") -> None:
    """Python's market result on the exported data; a vitest compares market.ts against it."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(ds.market, indent=1) + "\n", encoding="utf-8")


# The public job posting the page was built for (feedback F-048).
ROLE_URL = "https://jobs.ashbyhq.com/seamflow/9de217aa-e703-49aa-b69a-02bc9fc0938d"


def write_about(builder: Builder, path: Path = WEB_CONTENT_DIR / "about.json") -> None:
    """Builder details from .env. Keeps the hand-written `why` paragraph."""
    current = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    about = {
        "name": builder.name,
        "role": "Special Projects",
        "roleUrl": ROLE_URL,
        "why": current.get("why", ""),
        "email": builder.email,
        "linkedin": builder.linkedin,
        "github": builder.github,
        "site": builder.site,
    }
    if "_draft" in current:
        about = {"_draft": current["_draft"], **about}
    path.write_text(json.dumps(about, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
