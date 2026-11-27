"""Transforms + models (SPEC 6.3-6.9): NANDO rows + seeds -> the dataset the site reads.

Pure function of its inputs: no network, no clock (the snapshot date comes from the rows).
"""

from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass, field
from typing import Any

from .countries import country_name
from .fmt import eur, eur_range, plural
from .model import charts as charts_mod
from .model.market import market_model, platform_deal
from .model.pain import pain_type
from .model.questions import questions_for
from .model.score import ScoreInput, breakdown, reasons, total
from .seeds import Seeds
from .sources.accreditation import industry_counts
from .sources.nando import NandoRow
from .sources.uk_register import UkBody
from .sources.uk_register import source as uk_source_of
from .transform.groups import checker_type, match_group, slug
from .transform.industries import industry_for
from .transform.product_types import Unmapped, assign
from .transform.size import band_from_breadth, size_for

NANDO_URL = "https://webgate.ec.europa.eu/single-market-compliance-space/#/notified-bodies"
NANDO_LABEL = "NANDO, EU Single Market Compliance Space"


@dataclass
class GroupReview:
    group_id: str
    name: str
    checker_type: str
    members: list[tuple[str, str, str]]  # (checker name, country, how matched)


@dataclass
class Dataset:
    snapshot: str
    meta: dict[str, Any]
    industries: list[dict[str, Any]]
    product_types: list[dict[str, Any]]
    checkers: list[dict[str, Any]]
    groups: list[dict[str, Any]]
    charts: dict[str, Any]
    findings: list[dict[str, str]]
    open_questions: list[dict[str, str]]
    assumptions: dict[str, Any]
    market: dict[str, Any]
    unmapped: list[Unmapped] = field(default_factory=list)
    unknown_legislations: list[str] = field(default_factory=list)
    group_review: list[GroupReview] = field(default_factory=list)
    log: list[str] = field(default_factory=list)


def _lower_first(s: str) -> str:
    return s[:1].lower() + s[1:] if s and not s[:2].isupper() else s


def uk_groups(uk_bodies: list[UkBody], seeds: Seeds) -> dict[str, set[str]]:
    """Parent group id -> industries in which that group has a body on the UK register (D-19)."""
    out: dict[str, set[str]] = defaultdict(set)
    for b in uk_bodies:
        rule, _ = match_group(b.name, seeds.group_rules)
        if rule:
            out[f"grp_{slug(rule.parent_group)}"] |= b.industries
    return out


def build(rows: list[NandoRow], seeds: Seeds, uk_bodies: list[UkBody] | None = None) -> Dataset:
    a = seeds.assumptions
    log: list[str] = []
    ind_order = {ind.id: i for i, ind in enumerate(seeds.industries)}
    depth_of = {ind.id: ind.depth for ind in seeds.industries}
    pt_seed_order = {pt.id: i for i, pt in enumerate(seeds.product_types)}
    pt_seed = {pt.id: pt for pt in seeds.product_types}

    industry_of, unknown_legs = industry_for(rows, seeds)
    for code in unknown_legs:
        log.append(f"Legislation {code} is not in industry_map.yaml; its rows were skipped.")
    rows = [r for r in rows if r.legislation_code in industry_of]
    pt_of_row, unmapped = assign(rows, industry_of, seeds.product_types, seeds.ignore_scope)
    snapshot = max((r.accessed for r in rows), default="")

    # ---------- bodies -> checkers ----------
    by_body: dict[str, list[int]] = defaultdict(list)
    for i, r in enumerate(rows):
        by_body[r.body_ref].append(i)

    raw_checkers: list[dict[str, Any]] = []
    for ref, idxs in by_body.items():
        rs = [rows[i] for i in idxs]
        name = Counter(r.body_name for r in rs).most_common(1)[0][0]
        nb = next((r.nb_number for r in rs if r.nb_number), None)
        countries = Counter(r.country for r in rs)
        if len(countries) > 1:
            log.append(f"{name}: rows disagree on country {dict(countries)}; using the most common.")
        inds = sorted({industry_of[r.legislation_code] for r in rs}, key=lambda x: ind_order[x])
        held = {pt_of_row[i] for i in idxs if i in pt_of_row}
        # A law whose lines were all excluded (e.g. PED "ALL", ATEX category sub-lines only) falls back to
        # the law's seeded product type. A notification NANDO shows with no lines gets none (D-34).
        for leg, fb in seeds.scope_fallback.items():
            leg_rows = [i for i in idxs if rows[i].legislation_code == leg]
            if (leg_rows and not any(i in pt_of_row for i in leg_rows)
                    and any((rows[i].scope_code or rows[i].scope_text).strip() for i in leg_rows)):
                held.add(fb)
        held = {p for p in held if not set(pt_seed[p].unless_any_of) & held}
        pts = sorted(held, key=lambda x: pt_seed_order[x])
        raw_checkers.append({
            "id": f"nb_{nb}" if nb else f"b_{slug(ref)}",
            "name": name,
            "nbNumber": nb,
            "country": countries.most_common(1)[0][0],
            "industryIds": inds,
            "productTypeIds": pts,
            "legislations": sorted({r.legislation_code for r in rs}),
            "sourceUrl": sorted(r.source_url for r in rs)[0],
        })
    raw_checkers.sort(key=lambda c: c["id"])
    ids = Counter(c["id"] for c in raw_checkers)
    dupes = [k for k, v in ids.items() if v > 1]
    if dupes:
        raise ValueError(f"Two bodies share an id: {dupes}. Use the NB number as body_ref.")

    # ---------- groups ----------
    group_of: dict[str, str] = {}
    group_name: dict[str, str] = {}
    group_seed_type: dict[str, str | None] = {}
    how_matched: dict[str, str] = {}
    for c in raw_checkers:
        rule, how = match_group(c["name"], seeds.group_rules)
        if rule:
            gid = f"grp_{slug(rule.parent_group)}"
            group_name[gid] = rule.parent_group
            if rule.checker_type and not group_seed_type.get(gid):
                group_seed_type[gid] = rule.checker_type
            else:
                group_seed_type.setdefault(gid, None)
        else:
            gid = f"grp_own_{c['id']}"
            group_name[gid] = c["name"]
            group_seed_type[gid] = None
        group_of[c["id"]] = gid
        how_matched[c["id"]] = how

    members: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for c in raw_checkers:
        members[group_of[c["id"]]].append(c)

    overrides = {o.parent_group.lower(): o for o in seeds.size_overrides}
    for o in seeds.size_overrides:
        if o.parent_group.lower() not in {n.lower() for n in group_name.values()}:
            log.append(f"size_overrides.csv: {o.parent_group} matches no group.")

    group_type: dict[str, str] = {}
    for gid, cs in members.items():
        n_countries = len({c["country"] for c in cs})
        n_inds = len({i for c in cs for i in c["industryIds"]})
        group_type[gid] = checker_type(n_countries, n_inds, group_seed_type.get(gid))

    # ---------- product types + pain ----------
    pt_count = Counter(p for c in raw_checkers for p in c["productTypeIds"])
    product_types: list[dict[str, Any]] = []
    for pt in seeds.product_types:
        n = pt_count.get(pt.id, 0)
        if n == 0:
            continue
        product_types.append({
            "id": pt.id, "industryId": pt.industry_id, "name": pt.name, "legalBasis": pt.legal_basis,
            "nCheckers": n, "painType": pain_type(n, depth_of[pt.industry_id], a),
            "sourceCodes": pt.codes + [f"{p}*" for p in pt.prefixes] + [f"/{p}/" for p in pt.patterns],
        })
    pain_of = {p["id"]: p["painType"] for p in product_types}
    cap_by_industry: dict[str, list[str]] = defaultdict(list)
    for p in product_types:
        if p["painType"] == "capacity":
            cap_by_industry[p["industryId"]].append(p["id"])

    # ---------- checkers: size, type, score, reasons, questions ----------
    uk = uk_groups(uk_bodies, seeds) if uk_bodies is not None else None
    ind_name = {ind.id: ind.name for ind in seeds.industries}
    legal_of = {ind.id: ind.legally_required for ind in seeds.industries}
    checkers: list[dict[str, Any]] = []
    for c in raw_checkers:
        gid = group_of[c["id"]]
        gname = group_name[gid]
        ov = overrides.get(gname.lower())
        band, basis = size_for(len(c["productTypeIds"]), ov.size_band if ov else None)
        g_cs = members[gid]
        g_inds = {i for x in g_cs for i in x["industryIds"]}
        g_countries = {x["country"] for x in g_cs}
        n_cap = sum(1 for p in c["productTypeIds"] if pain_of.get(p) == "capacity")
        n_comp = sum(1 for p in c["productTypeIds"] if pain_of.get(p) == "competition")
        s = ScoreInput(
            industry_ids=c["industryIds"], industry_names=[ind_name[i] for i in c["industryIds"]],
            country=c["country"], country_name=country_name(c["country"]), size_band=band, size_basis=basis,
            n_product_types=len(c["productTypeIds"]), n_capacity=n_cap, n_competition=n_comp,
            group_name=gname, group_checkers=len(g_cs), group_industries=len(g_inds), group_countries=len(g_countries),
        )
        factors = breakdown(s, depth_of, a["score_weights"])
        main = c["industryIds"][0]
        caps = cap_by_industry.get(main, [])
        tight = (sum(1 for p in caps if p in c["productTypeIds"]), len(caps), ind_name[main]) if len(caps) >= 2 else None
        why = reasons(s, factors, tight, a["capacity_pain_max_checkers"])
        # Ask about the tightest product type in the checker's main industry first.
        cap_pts = sorted((p for p in c["productTypeIds"] if pain_of.get(p) == "capacity"),
                         key=lambda p: (ind_order[pt_seed[p].industry_id], pt_count[p], pt_seed_order[p]))
        legally = any(legal_of[i] == "yes" for i in c["industryIds"])
        qs = questions_for(
            {"capacity_pain": n_cap > 0, "competition_pain": n_comp > 0,
             "global_group": group_type[gid] == "global_group", "legally_required": legally},
            _lower_first(pt_seed[cap_pts[0]].name) if cap_pts else None,
            seeds.questions,
        )
        checkers.append({
            "id": c["id"], "name": c["name"], "nbNumber": c["nbNumber"], "country": c["country"],
            "industryIds": c["industryIds"], "productTypeIds": c["productTypeIds"],
            "parentGroupId": gid, "checkerType": group_type[gid], "legallyRequired": legally,
            "ukApproved": bool(uk.get(gid, set()) & set(c["industryIds"])) if uk is not None else "unknown",
            "sizeBand": band, "sizeBasis": basis, "targetScore": total(factors), "scoreBreakdown": factors,
            "scoreReasons": why, "firstCallQuestions": qs, "sourceUrl": c["sourceUrl"],
        })

    # ---------- industries ----------
    nando_source = {"label": NANDO_LABEL, "url": NANDO_URL, "accessed": snapshot}
    industries: list[dict[str, Any]] = []
    meta_sources: list[dict[str, str]] = [nando_source] if rows else []
    for ind in seeds.industries:
        base: dict[str, Any] = {
            "id": ind.id, "name": ind.name, "plainDescription": ind.plain_description, "subSectors": ind.sub_sectors,
            "depth": ind.depth, "legallyRequired": ind.legally_required,
            "nCheckers": None, "nGroups": None, "nProductTypes": None, "marketEstimateEur": None,
            "upcomingRules": [
                {"date": str(r["date"]), "text": r["text"], "sourceUrl": r["source_url"], "verified": bool(r.get("verified"))}
                for r in ind.upcoming_rules
            ],
            "sources": [],
        }
        if ind.depth == "full":
            cs = [c for c in checkers if ind.id in c["industryIds"]]
            if cs:
                base["nCheckers"] = len(cs)
                base["nGroups"] = len({c["parentGroupId"] for c in cs})
                base["nProductTypes"] = sum(1 for p in product_types if p["industryId"] == ind.id)
                base["sources"] = [nando_source]
            else:
                log.append(f"{ind.name}: no NANDO rows yet; counts show as '—'.")
        elif ind.depth == "count":
            n, rows_bd, src = industry_counts(seeds.accreditation, ind.id)
            base["nCheckers"] = n
            base["countBreakdown"] = rows_bd
            if src:
                source = {"label": src["label"], "url": src["url"], "accessed": str(src["accessed"])}
                base["sources"] = [source]
                if source not in meta_sources:
                    meta_sources.append(source)
            if n is None:
                log.append(f"{ind.name}: no accreditation count entered yet (accreditation_counts.yaml); shows '—'.")
        else:
            ns = ind.next_step or {}
            base["nextStep"] = {"dataNeeded": ns.get("data_needed", ""), "whereItLives": ns.get("where_it_lives", "")}
            if ns.get("url"):
                base["nextStep"]["url"] = ns["url"]
        industries.append(base)

    # ---------- market ----------
    market = market_model(industries, checkers, a)
    value_of = {r["id"]: r["value"] for r in market["byIndustry"]}
    for ind in industries:
        ind["marketEstimateEur"] = value_of.get(ind["id"])

    # ---------- groups ----------
    groups: list[dict[str, Any]] = []
    group_review: list[GroupReview] = []
    for gid in sorted(members):
        cs = members[gid]
        inds = sorted({i for c in cs for i in c["industryIds"]}, key=lambda x: ind_order[x])
        pts = {p for c in cs for p in c["productTypeIds"]}
        ov = overrides.get(group_name[gid].lower())
        groups.append({
            "id": gid, "name": group_name[gid], "checkerType": group_type[gid], "nCheckers": len(cs),
            "industryIds": inds, "countries": sorted({c["country"] for c in cs}), "nProductTypes": len(pts),
            "sizeBand": ov.size_band if ov else band_from_breadth(len(pts)),
            "platformDealEur": platform_deal(gid, checkers, a),
        })
        if len(cs) > 1 or group_type[gid] == "global_group":
            group_review.append(GroupReview(gid, group_name[gid], group_type[gid],
                                            [(c["name"], c["country"], how_matched[c["id"]]) for c in cs]))

    # ---------- meta, charts, findings, questions ----------
    if uk_bodies:
        meta_sources.append(uk_source_of(uk_bodies))
    meta = {
        "snapshotDate": snapshot,
        "buildCostUsd": 0,
        "counts": {
            "industries": sum(1 for i in industries if i["depth"] != "next" and i["nCheckers"] is not None),
            "productTypes": len(product_types),
            "checkers": len(checkers),
            "groups": len(groups),
        },
        "sources": meta_sources,
        "seamflowPosts": [{"label": p["title"], "url": p["url"], "accessed": str(p.get("accessed") or "")}
                          for p in seeds.posts],
    }
    charts = charts_mod.build_charts(industries, product_types, groups, len(checkers), nando_source, snapshot,
                                     a["capacity_pain_max_checkers"], a["competition_pain_min_checkers"])
    findings = _findings(seeds, industries, product_types, groups, market, snapshot)
    open_questions = [{"question": q["question"], "whyItMatters": q["why_it_matters"],
                       "whatWouldSettleIt": q["what_would_settle_it"]} for q in seeds.open_questions]

    return Dataset(
        snapshot=snapshot, meta=meta, industries=industries, product_types=product_types, checkers=checkers,
        groups=groups, charts=charts, findings=findings, open_questions=open_questions, assumptions=a,
        market=market, unmapped=unmapped, unknown_legislations=unknown_legs, group_review=group_review, log=log,
    )


def _findings(seeds: Seeds, industries: list[dict], product_types: list[dict], groups: list[dict],
              market: dict, snapshot: str) -> list[dict[str, str]]:
    """Builder-written cards win (findings.yaml). Otherwise write them from the data."""
    if seeds.findings:
        return [{"eyebrow": f["eyebrow"], "headline": f["headline"], "body": f["body"],
                 "deepLink": f.get("deep_link") or f.get("deepLink") or "/explore"} for f in seeds.findings]
    out: list[dict[str, str]] = []
    by_ind = sorted(market["byIndustry"], key=lambda r: (-r["value"]["mid"], r["id"]))
    if by_ind:
        top = by_ind[0]
        ind = next(i for i in industries if i["id"] == top["id"])
        out.append({
            "eyebrow": "Biggest industry",
            "headline": f"{top['name']}: about {eur(top['value']['mid'])} a year",
            "body": (f"Estimate, range {eur_range(top['value'])}. Built from {plural(ind['nCheckers'] or 0, 'approved checker')} "
                     "× assumed reviewers × assumed price."),
            "deepLink": f"/explore?industry={top['id']}",
        })
    cap = sorted((p for p in product_types if p["painType"] == "capacity"), key=lambda p: (p["nCheckers"], p["id"]))
    if cap:
        p = cap[0]
        ind_name = next(i["name"] for i in industries if i["id"] == p["industryId"])
        n_cap = len(cap)
        limit = seeds.assumptions['capacity_pain_max_checkers']
        share = (f"The only product type with {limit} or fewer approved checkers." if n_cap == 1 else
                 f"One of {n_cap} product types with {limit} or fewer approved checkers.")
        seed_pt = next((s for s in seeds.product_types if s.id == p["id"]), None)
        notes = [leg.note for ind in seeds.industries for leg in ind.legislations
                 if leg.note and seed_pt is not None and leg.code in (seed_pt.legislations or [])]
        out.append({
            "eyebrow": "Tightest bottleneck",
            "headline": f"{plural(p['nCheckers'], 'approved checker')} for {_lower_first(p['name'])}",
            "body": " ".join([f"{ind_name}, {p['legalBasis']}.", share, *notes[:1]]),
            "deepLink": f"/explore?industry={p['industryId']}&product={p['id']}",
        })
    comp = sorted((p for p in product_types if p["painType"] == "competition"), key=lambda p: (-p["nCheckers"], p["id"]))
    if comp:
        p = comp[0]
        ind_name = next(i["name"] for i in industries if i["id"] == p["industryId"])
        out.append({
            "eyebrow": "Most crowded",
            "headline": f"{plural(p['nCheckers'], 'approved checker')} for {_lower_first(p['name'])}",
            "body": f"{ind_name}, {p['legalBasis']}. The most checkers competing for the same manufacturers.",
            "deepLink": f"/explore?industry={p['industryId']}&product={p['id']}",
        })
    if groups:
        g = sorted(groups, key=lambda g: (-g["platformDealEur"]["mid"], g["id"]))[0]
        out.append({
            "eyebrow": "Biggest platform deal",
            "headline": f"{g['name']}: {plural(g['nCheckers'], 'checker')} in {plural(len(g['countries']), 'country', 'countries')}",
            "body": (f"Across {plural(len(g['industryIds']), 'industry', 'industries')}. "
                     f"Platform-deal estimate {eur_range(g['platformDealEur'])} a year."),
            "deepLink": f"/where-to-sell?group={g['id']}#groups",
        })
    return out
