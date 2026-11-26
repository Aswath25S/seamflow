"""Polite cached fetcher. SPEC 6.2 and rule 4.

- Reads and obeys robots.txt per host (404 = no rules; 401/403 = everything disallowed).
- Waits at least `min_interval` seconds between requests to the same host.
- Times out after 15 s; retries 5xx up to 3 times; stops on 403/429 for the rest of the run.
- Sends an identifying User-Agent.
- Caches every response to data/raw/{host}/{sha1(url)}.html (+ .json metadata). A cached URL
  is never refetched unless `refresh=True`.
- Removes email addresses and phone numbers before anything is cached or returned, so personal
  contact details never reach disk (SPEC rule 5).
"""

from __future__ import annotations

import hashlib
import json
import re
import time
import urllib.robotparser
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable
from urllib.parse import urlsplit

import httpx
from tenacity import retry, retry_if_exception_type, stop_after_attempt, wait_exponential

from .config import RAW_DIR


_PLUS = r"(?:\+|&#x2B;|&#43;|&plus;)"
_EMAIL = re.compile(r"(mailto:)?[\w.+-]+(?:@|&#64;|&#x40;)[\w-]+\.[\w.-]+", re.I)
_TEL_INTL = re.compile(_PLUS + r"\d[\d\s()./-]{8,}\d", re.I)
_TEL_LABELLED = re.compile(r"(Telephone|Phone|Tel\.?|Fax)(\s*</?[^>]*>\s*)*\s*(?:" + _PLUS + r"|[\d(])[\d\s()./+-]{6,}", re.I)
# <dt>…contact…</dt><dd>VALUE</dd>: blank any value labelled as a contact (names, numbers, addresses).
_CONTACT_FIELD = re.compile(r"(<dt[^>]*>[^<]*contact[^<]*</dt>\s*<dd[^>]*>)[^<]*(</dd>)", re.I)


def scrub(text: str) -> str:
    """Drop emails, phone numbers and contact-labelled values. Idempotent."""
    text = _CONTACT_FIELD.sub(r"\1[removed]\2", text)
    text = _EMAIL.sub("[removed]", text)
    text = _TEL_LABELLED.sub(lambda m: m.group(1) + " [removed]", text)
    text = _TEL_INTL.sub("[removed]", text)
    return re.sub(r"tel:[^\"'<\s]+", "tel:[removed]", text)


class Blocked(RuntimeError):
    """The host refused us (robots.txt, 403 or 429). Stop and fall back to manual entry."""


class _ServerError(RuntimeError):
    pass


@dataclass(frozen=True)
class FetchResult:
    url: str
    status: int
    text: str
    from_cache: bool
    fetched_at: str  # ISO timestamp of the original fetch


def cache_path(cache_dir: Path, url: str) -> Path:
    host = urlsplit(url).netloc or "local"
    return cache_dir / host / f"{hashlib.sha1(url.encode('utf-8')).hexdigest()}.html"


class PoliteFetcher:
    def __init__(
        self,
        user_agent: str,
        cache_dir: Path = RAW_DIR,
        min_interval: float = 1.0,
        timeout: float = 15.0,
        refresh: bool = False,
        client: httpx.Client | None = None,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        if not user_agent.startswith("TICMarketMapBot/"):
            raise ValueError("User-Agent must identify the scraper (SPEC 6.2).")
        self.user_agent = user_agent
        self.cache_dir = cache_dir
        self.min_interval = max(1.0, min_interval)
        self.refresh = refresh
        self.client = client or httpx.Client(timeout=timeout, follow_redirects=True)
        self.client.headers["User-Agent"] = user_agent
        self._clock = clock
        self._sleep = sleep
        self._last: dict[str, float] = {}
        self._robots: dict[str, urllib.robotparser.RobotFileParser] = {}
        self.blocked_hosts: set[str] = set()
        self.requests_made = 0

    # ---------- politeness ----------
    def _wait(self, host: str) -> None:
        last = self._last.get(host)
        if last is not None:
            gap = self._clock() - last
            if gap < self.min_interval:
                self._sleep(self.min_interval - gap)
        self._last[host] = self._clock()

    def _raw_get(self, url: str) -> httpx.Response:
        host = urlsplit(url).netloc
        if host in self.blocked_hosts:
            raise Blocked(f"{host} refused an earlier request; not retrying this run.")
        self._wait(host)
        self.requests_made += 1
        resp = self.client.get(url)
        if resp.status_code in (403, 429):
            self.blocked_hosts.add(host)
            raise Blocked(f"{host} answered {resp.status_code} for {url}. Stopping (SPEC rule 4).")
        return resp

    def robots_for(self, url: str) -> urllib.robotparser.RobotFileParser:
        parts = urlsplit(url)
        base = f"{parts.scheme}://{parts.netloc}"
        if base in self._robots:
            return self._robots[base]
        rp = urllib.robotparser.RobotFileParser()
        robots_url = f"{base}/robots.txt"
        rp.set_url(robots_url)
        try:
            resp = self._raw_get(robots_url)
        except Blocked:
            rp.disallow_all = True
            self._robots[base] = rp
            return rp
        if resp.status_code in (401, 403):
            rp.disallow_all = True
        elif resp.status_code >= 400:
            rp.allow_all = True
        else:
            rp.parse(resp.text.splitlines())
        self._robots[base] = rp
        return rp

    def allowed(self, url: str) -> bool:
        return self.robots_for(url).can_fetch(self.user_agent, url)

    # ---------- public ----------
    def get(self, url: str) -> FetchResult:
        path = cache_path(self.cache_dir, url)
        meta_path = path.with_suffix(".json")
        if path.exists() and meta_path.exists() and not self.refresh:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            text = scrub(path.read_text(encoding="utf-8"))  # also cleans caches written by older scrubbers
            return FetchResult(url, meta["status"], text, True, meta["fetched_at"])

        if not self.allowed(url):
            raise Blocked(f"robots.txt disallows {url}")

        resp = self._get_with_retries(url)
        text = scrub(resp.text)
        fetched_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        meta_path.write_text(
            json.dumps({"url": url, "status": resp.status_code, "fetched_at": fetched_at,
                        "content_type": resp.headers.get("content-type", "")}),
            encoding="utf-8",
        )
        return FetchResult(url, resp.status_code, text, False, fetched_at)

    @retry(
        retry=retry_if_exception_type(_ServerError),
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=1, max=8),
        reraise=True,
    )
    def _get_with_retries(self, url: str) -> httpx.Response:
        resp = self._raw_get(url)
        if resp.status_code >= 500:
            raise _ServerError(f"{resp.status_code} for {url}")
        return resp
