from __future__ import annotations

import httpx
import pytest

from tic.http import Blocked, PoliteFetcher, scrub

UA = "TICMarketMapBot/1.0 (+contact: https://example.org)"


class Clock:
    def __init__(self) -> None:
        self.t = 0.0
        self.slept: list[float] = []

    def now(self) -> float:
        return self.t

    def sleep(self, s: float) -> None:
        self.slept.append(s)
        self.t += s


def make(handler, tmp_path, clock=None, **kw) -> PoliteFetcher:
    clock = clock or Clock()
    client = httpx.Client(transport=httpx.MockTransport(handler))
    return PoliteFetcher(UA, cache_dir=tmp_path, client=client, clock=clock.now, sleep=clock.sleep, **kw)


def test_user_agent_must_identify_scraper(tmp_path) -> None:
    with pytest.raises(ValueError):
        PoliteFetcher("Mozilla/5.0", cache_dir=tmp_path)


def test_obeys_robots(tmp_path) -> None:
    def handler(req: httpx.Request) -> httpx.Response:
        if req.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nDisallow: /private\n")
        return httpx.Response(200, text="ok")

    f = make(handler, tmp_path)
    assert f.get("https://x.test/public").text == "ok"
    with pytest.raises(Blocked):
        f.get("https://x.test/private/page")


def test_missing_robots_allows_all(tmp_path) -> None:
    f = make(lambda req: httpx.Response(404 if req.url.path == "/robots.txt" else 200, text="ok"), tmp_path)
    assert f.allowed("https://x.test/anything")


def test_waits_between_requests_to_same_host(tmp_path) -> None:
    clock = Clock()
    f = make(lambda req: httpx.Response(200, text="ok"), tmp_path, clock)
    f.get("https://x.test/a")
    f.get("https://x.test/b")
    assert clock.slept and all(s <= 1.0 for s in clock.slept)
    assert sum(clock.slept) >= 1.0


def test_cache_is_reused(tmp_path) -> None:
    calls: list[str] = []

    def handler(req: httpx.Request) -> httpx.Response:
        calls.append(req.url.path)
        return httpx.Response(200, text="body")

    f = make(handler, tmp_path)
    first = f.get("https://x.test/a")
    second = f.get("https://x.test/a")
    assert not first.from_cache and second.from_cache
    assert calls.count("/a") == 1


def test_stops_on_429(tmp_path) -> None:
    def handler(req: httpx.Request) -> httpx.Response:
        if req.url.path == "/robots.txt":
            return httpx.Response(404)
        return httpx.Response(429)

    f = make(handler, tmp_path)
    with pytest.raises(Blocked):
        f.get("https://x.test/a")
    with pytest.raises(Blocked):
        f.get("https://x.test/b")
    assert "x.test" in f.blocked_hosts


def test_retries_server_errors(tmp_path) -> None:
    n = {"a": 0}

    def handler(req: httpx.Request) -> httpx.Response:
        if req.url.path == "/robots.txt":
            return httpx.Response(404)
        n["a"] += 1
        return httpx.Response(503 if n["a"] < 2 else 200, text="ok")

    f = make(handler, tmp_path)
    assert f.get("https://x.test/a").text == "ok"
    assert n["a"] == 2


def test_scrub_removes_contact_details() -> None:
    html = ('<dt>Email</dt><dd><a href="mailto:jane.doe@example.org">jane.doe@example.org</a></dd>'
            '<dt>Telephone</dt>\n<dd>+44(0)20 7946 0018</dd><a href="tel:+442079460018">call</a>'
            '<dt class="b">Legislative area contact name</dt>\n<dd class="m">Jane Doe </dd>'
            '<dt>Legislative area contact telephone</dt><dd>&#x2B;44 (0)20 7946 0991 </dd>'
            '<p>Body number 0038, Regulation (EU) 2017/745</p>')
    out = scrub(html)
    assert "jane" not in out.lower() and "7946" not in out and "0018" not in out and "0991" not in out
    assert scrub(out) == out
    assert "0038" in out and "2017/745" in out
