"""Paths and builder settings. Reads the repo-root .env (laptop only)."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = REPO_ROOT / "data"
SEED_DIR = DATA_DIR / "seed"
RAW_DIR = DATA_DIR / "raw"
CLEAN_DIR = DATA_DIR / "clean"   # parsed, personal-data-free source rows (committed)
WEB_DATA_DIR = REPO_ROOT / "web" / "public" / "data"
WEB_CONTENT_DIR = REPO_ROOT / "web" / "src" / "content"
DECISIONS = REPO_ROOT / "docs" / "DECISIONS.md"


def _load_dotenv(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        values[key.strip()] = value.strip()
    return values


@dataclass(frozen=True)
class Builder:
    name: str
    email: str
    linkedin: str
    site: str
    github: str = ""

    @property
    def user_agent(self) -> str:
        # The portfolio site, never the email: the email is for the About page only (feedback F-029).
        return f"TICMarketMapBot/1.0 (+contact: {self.site})"


def load_builder() -> Builder:
    env = {**_load_dotenv(REPO_ROOT / ".env"), **os.environ}
    return Builder(
        name=env.get("BUILDER_NAME", "Aswath Suresh"),
        email=env.get("BUILDER_EMAIL", ""),
        linkedin=env.get("BUILDER_LINKEDIN", ""),
        site=env.get("BUILDER_SITE", "https://aswath.app"),
        github=env.get("BUILDER_GITHUB", ""),
    )
