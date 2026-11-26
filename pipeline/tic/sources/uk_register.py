"""Optional UK lens: the UK Market Conformity Assessment Bodies register (SPEC 3).

Source: https://find-a-conformity-assessment-body.service.gov.uk/ (Open Government Licence;
robots.txt 404 = no rules; DECISIONS R-06). Server-rendered HTML: a paged A-Z list, then one
profile page per body. We keep organisation fields only: name, body number, registered office
location, body types and legislative areas. Contact details are never parsed, and the fetcher
scrubs emails and phone numbers before caching.
"""

from __future__ import annotations

import csv
import re
from dataclasses import asdict, dataclass
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from selectolax.lexbor import LexborHTMLParser

from ..http import PoliteFetcher

BASE = "https://find-a-conformity-assessment-body.service.gov.uk/"
LIST_URL = BASE + "?sort=a2z&pagenumber={n}"
LABEL = "UK Market Conformity Assessment Bodies register"
FIELDS = ["slug", "name", "body_number", "location", "body_types", "legislative_areas", "profile_url", "accessed"]

# UK legislative area (as the register names it) -> our industry id. Areas not listed are not
# in SPEC 3's industries and are ignored.
AREA_INDUSTRY = {
    "medical devices": "medical",
    "in vitro diagnostic medical devices": "medical",
    "machinery": "machinery",
    "lifts": "machinery",
    "cableway installations": "machinery",
    "noise emission in the environment by equipment for use outdoors": "machinery",
    "outdoor noise": "machinery",
    "radio equipment": "electrical",
    "electromagnetic compatibility": "electrical",
    "equipment and protective systems for use in potentially explosive atmospheres": "electrical",
    "pressure equipment": "energy",
    "simple pressure vessels": "energy",
    "gas appliances and burning fuels": "energy",
    "gas appliances": "energy",
    "gas appliances and related": "energy",
    "noise emissions in the environment by equipment for use outdoors": "machinery",
    "transportable pressure equipment": "energy",
    "personal protective equipment": "other_regulated",
    "toys": "other_regulated",
    "measuring instruments": "other_regulated",
    "marine equipment": "other_regulated",
    "recreational craft and personal watercraft": "other_regulated",
    "recreational craft": "other_regulated",
}


@dataclass(frozen=True)
class UkBody:
    slug: str
    name: str
    body_number: str
    location: str
    body_types: str          # ";"-joined
    legislative_areas: str   # ";"-joined
    profile_url: str
    accessed: str

    @property
    def industries(self) -> set[str]:
        return {AREA_INDUSTRY[a.lower()] for a in self.legislative_areas.split(";") if a.lower() in AREA_INDUSTRY}


def parse_list(html: str) -> tuple[list[str], int | None]:
    """Profile slugs on one list page, and the total number of bodies if shown."""
    t = LexborHTMLParser(html)
    slugs: list[str] = []
    for a in t.css("a[href*='/search/cab-profile/']"):
        path = urlsplit(a.attributes.get("href") or "").path
        slug = path.rstrip("/").rsplit("/", 1)[-1]
        if slug and slug not in slugs:
            slugs.append(slug)
    m = re.search(r"of\s*<span[^>]*>\s*([\d,]+)\s*</span>\s*bodies", html)
    return slugs, (int(m.group(1).replace(",", "")) if m else None)


def _after_label(lines: list[str], label: str) -> str:
    for i, line in enumerate(lines):
        if line == label and i + 1 < len(lines):
            return lines[i + 1]
    return ""


def parse_profile(html: str, slug: str, url: str, accessed: str) -> UkBody:
    t = LexborHTMLParser(html)
    main = t.css_first("main") or t.body
    lines = [ln.strip() for ln in main.text(separator="\n").splitlines() if ln.strip()]
    name = _after_label(lines, "CAB name") or (t.css_first("h1").text(strip=True) if t.css_first("h1") else slug)
    number = _after_label(lines, "Body number")
    if not re.fullmatch(r"\d{4}", number):
        number = ""
    location = _after_label(lines, "Registered office location")
    types: list[str] = []
    if "Body type" in lines:
        i = lines.index("Body type") + 1
        while i < len(lines) and lines[i] not in ("Legislative areas", "Product schedules"):
            types.append(lines[i])
            i += 1
    return UkBody(slug, name, number, location, ";".join(types), ";".join(active_areas(t)), url, accessed)


INACTIVE = {"archived", "provisional", "pending", "suspended", "withdrawn"}


def active_areas(t: LexborHTMLParser) -> list[str]:
    """Area titles from the legislative-area rows, skipping any with an inactive status tag.

    Only the title (a link or a plain span) is read. Each row's expandable "Details" block (contact name/telephone)
    is never parsed.
    """
    areas: list[str] = []
    for title in t.css(".legislative-area-title-and-status"):
        link = title.css_first("a") or title.css_first("span")  # some areas are plain text, not links
        if link is None:
            continue
        status = {tag.text(strip=True).lower() for tag in title.css(".cab-status-tag")}
        name = " ".join(link.text().split())
        if name and not (status & INACTIVE) and name not in areas:
            areas.append(name)
    return areas


def collect(fetcher: PoliteFetcher, max_pages: int = 50) -> list[UkBody]:
    slugs: list[str] = []
    total = None
    for n in range(1, max_pages + 1):
        page = fetcher.get(LIST_URL.format(n=n))
        found, t = parse_list(page.text)
        total = total or t
        new = [s for s in found if s not in slugs]
        if not new:
            break
        slugs += new
        if total and len(slugs) >= total:
            break
    bodies = []
    for slug in slugs:
        url = urljoin(BASE, f"search/cab-profile/{slug}")
        res = fetcher.get(url)
        bodies.append(parse_profile(res.text, slug, url, res.fetched_at[:10]))
    if total and len(bodies) != total:
        print(f"warning: register says {total} bodies, collected {len(bodies)}")
    return bodies


def write(bodies: list[UkBody], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        for b in sorted(bodies, key=lambda b: b.slug):
            w.writerow(asdict(b))


def read(path: Path) -> list[UkBody]:
    with path.open(encoding="utf-8", newline="") as f:
        return [UkBody(**{k: row[k] for k in FIELDS}) for row in csv.DictReader(f)]


def source(bodies: list[UkBody]) -> dict[str, str]:
    accessed = max((b.accessed for b in bodies), default="")
    return {"label": LABEL, "url": BASE, "accessed": accessed}


def nb_numbers(bodies: list[UkBody]) -> set[str]:
    """Body numbers on the UK register (kept for reference; matching to NANDO is by group, D-19)."""
    return {b.body_number for b in bodies if b.body_number}
