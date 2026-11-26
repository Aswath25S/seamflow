from __future__ import annotations

from tic.sources.uk_register import parse_list, parse_profile

LIST = """<div><span>Showing 1 - 20 of <span class="govuk-!-font-weight-bold">196</span> bodies</span>
<a href="/search/cab-profile/acme-ltd?returnUrl=%252F">Acme Ltd</a>
<a href="/search/cab-profile/acme-ltd?returnUrl=%252F">More information on Acme Ltd</a>
<a href="/search/cab-profile/beta-cert?returnUrl=%252F">Beta Cert</a></div>"""

PROFILE = """<main><h1>Acme Ltd</h1>
<dl><dt>CAB name</dt><dd>Acme Ltd</dd><dt>Body number</dt><dd>0038</dd>
<dt>Email</dt><dd>[removed]</dd><dt>Registered office location</dt><dd>United Kingdom</dd></dl>
<h3>Body type</h3><p>Approved body</p><p>NI Notified body</p>
<h2>Legislative areas</h2>
<div class="legislative-area-title-and-status"><div><a href="#">
   Pressure equipment </a></div></div>
<p>Regulation : Pressure Equipment (Safety) Regulations 2016</p>
<details><dl><dt>Legislative area contact name</dt><dd>[removed]</dd></dl></details>
<div class="legislative-area-title-and-status"><div><span>Medical devices</span></div></div>
<h4>Archived legislative areas</h4>
<div class="legislative-area-title-and-status"><div><a href="#">Construction products</a></div>
<div class="tag-container"><strong class="cab-status-tag">Archived</strong></div></div>
<h2>Product schedules</h2></main>"""


def test_parse_list() -> None:
    slugs, total = parse_list(LIST)
    assert slugs == ["acme-ltd", "beta-cert"] and total == 196


def test_parse_profile_keeps_organisation_fields_only() -> None:
    b = parse_profile(PROFILE, "acme-ltd", "https://example.org/acme", "2026-11-26")
    assert b.name == "Acme Ltd" and b.body_number == "0038" and b.location == "United Kingdom"
    assert b.body_types == "Approved body;NI Notified body"
    assert b.legislative_areas == "Pressure equipment;Medical devices"  # archived area skipped
    assert b.industries == {"energy", "medical"}
