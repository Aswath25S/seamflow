// Bottlenecks (scarce and crowded product types), Group deals, Top checkers (named in feedback F-049 to F-051).
import { useMemo, useRef, useState } from "react";
import { CheckerDetail } from "../components/CheckerDetail";
import { FilterRow, FilterSelect } from "../components/FilterSelect";
import { Collapse, FadeIn } from "../components/motion";
import type { CoreData } from "../lib/data";
import { useHeavyWhenNear } from "../lib/data";
import { countryName, formatInt, formatRange, groupLabel, SIZE_LABEL, TYPE_LABEL } from "../lib/format";
import { scrollToId, setUrl, useUrlState } from "../lib/url";
import type { Checker, Group, PainType, ProductType } from "../types";
import { Heatmap } from "../components/Heatmap";
import { checkerMeta, FIRST_LINE } from "./Explorer";
import { InfoTip, Term } from "../components/InfoTip";
import { ScoreBar } from "../components/lists";
import { Sheet } from "../components/misc";
import { EstimateTag, LinkButton, PainTag, Section, SectionHeader, Tag, Toggle, TypeTag, cx } from "../components/primitives";

function openInExplorer(industry: string, product?: string | null, checker?: string | null) {
  setUrl({ industry, product: product ?? null, checker: checker ?? null, group: null });
  scrollToId("explore");
}

/** How many checkers the Targets list shows (also used in the Targets page headline). */
export const TOP_TARGETS = 15;

// ---------- 5. Bottlenecks: scarce and crowded ----------
const PAIN_COPY: Record<Exclude<PainType, "none">, { title: string; copy: string; post: { label: string; url: string } }> = {
  capacity: {
    title: "Scarce",
    copy: "Few approved checkers usually means long queues: the checkers that exist are stretched, and every hour of reviewer time saved goes straight to the backlog.",
    post: { label: "What excites and worries TIC leaders about AI", url: "https://www.seamflow.com/blog/what-excites-and-worries-tic-leaders-about-ai" },
  },
  competition: {
    title: "Crowded",
    copy: "Many checkers compete for the same manufacturers. Seamflow's own analysis argues turnaround, progress visibility and audit-ready records decide who keeps the client.",
    post: { label: "AI and the competitive landscape in TIC", url: "https://www.seamflow.com/blog/ai-competitive-landscape-tic-five-years" },
  },
};

export function Pain({ core }: { core: CoreData }) {
  const a = core.assumptions;
  const indName = (id: string) => core.industries.find((i) => i.id === id)?.name ?? id;
  const full = new Set(core.industries.filter((i) => i.depth === "full").map((i) => i.id));
  const pts = core.productTypes.filter((p) => full.has(p.industryId));
  const cols: { type: Exclude<PainType, "none">; list: ProductType[]; all: number }[] = [
    { type: "capacity", list: pts.filter((p) => p.painType === "capacity").sort((x, y) => x.nCheckers - y.nCheckers), all: 0 },
    { type: "competition", list: pts.filter((p) => p.painType === "competition").sort((x, y) => y.nCheckers - x.nCheckers), all: 0 },
  ];
  const max = Math.max(1, ...pts.map((p) => p.nCheckers));
  return (
    <Section id="pain" dark label="Bottlenecks: scarce and crowded product types">
      <div className="container-x section-y">
        <SectionHeader
          dark
          eyebrow="Bottlenecks"
          title="Two kinds of bottleneck, **two ways in**"
          note={
            <>
              Scarce: {a.capacity_pain_max_checkers} or fewer approved checkers. Crowded: {a.competition_pain_min_checkers} or more. See{" "}
              <a href="/method#m-pain" className="underline underline-offset-2 hover:text-white">
                Method §4
              </a>
              .
            </>
          }
        />
        <div className="grid grid-cols-1 lg:grid-cols-2 border border-dark-line">
          {cols.map((col, ci) => {
            const c = PAIN_COPY[col.type];
            return (
              <div key={col.type} className={cx("p-6 lg:p-10 flex flex-col", ci === 1 && "border-t lg:border-t-0 lg:border-l border-dark-line")}>
                <div className="flex items-center gap-3">
                  <PainTag pain={col.type} dark />
                  <InfoTip dark label={`About ${c.title.toLowerCase()}`} source={{ label: "Thresholds (Method §4)", url: "/method#m-pain" }} date={core.meta.snapshotDate}>
                    {col.type === "capacity"
                      ? `Product types with ${a.capacity_pain_max_checkers} or fewer approved checkers.`
                      : `Product types with ${a.competition_pain_min_checkers} or more approved checkers.`}
                  </InfoTip>
                </div>
                <div className="flex items-baseline gap-3 mt-8">
                  <span className="t-stat">{col.list.length}</span>
                  <span className="t-unit">{col.list.length === 1 ? "product type" : "product types"}</span>
                </div>
                <p className="text-white text-[18px] mt-3">
                  {col.type === "capacity" ? (
                    <>
                      {col.list.length === 1 ? "has" : "have"} {a.capacity_pain_max_checkers} or fewer approved checkers, so{" "}
                      <Term k="capacityPain" dark>
                        queues build up
                      </Term>
                    </>
                  ) : (
                    <>
                      {col.list.length === 1 ? "has" : "have"} {a.competition_pain_min_checkers} or more approved checkers,{" "}
                      <Term k="competitionPain" dark>
                        competing for the same manufacturers
                      </Term>
                    </>
                  )}
                </p>
                <ol className="list-none m-0 p-0 mt-8 border-t border-dark-line">
                  {col.list.slice(0, 10).map((p, i) => (
                    <li key={p.id} className="border-b border-dark-line">
                      <button
                        type="button"
                        onClick={() => openInExplorer(p.industryId, p.id)}
                        className="group w-full grid grid-cols-[28px_1fr_auto] lg:grid-cols-[28px_1fr_160px_40px] items-center gap-x-3 gap-y-1 py-3 text-left"
                      >
                        <span className="t-mono !text-[12px] text-dark-muted">{String(i + 1).padStart(2, "0")}</span>
                        <span className="min-w-0">
                          <span className="block text-white text-[16px] leading-snug group-hover:text-accent ease transition-colors">{p.name}</span>
                          <span className="block text-[12px] text-dark-muted mt-0.5">{indName(p.industryId)}</span>
                        </span>
                        <span className="hidden lg:block h-[3px] bg-dark-line relative" aria-hidden="true">
                          <span
                            className={cx("absolute inset-y-0 left-0", col.type === "capacity" ? "bg-[#FDBA8C]" : "bg-accent")}
                            style={{ width: `${Math.max(2, (p.nCheckers / max) * 100)}%` }}
                          />
                        </span>
                        <span className="t-mono !text-[14px] text-white text-right">{p.nCheckers}</span>
                      </button>
                    </li>
                  ))}
                  {col.list.length === 0 && <li className="py-4 text-dark-muted text-[15px]">None at the current threshold.</li>}
                </ol>
                <div className="mt-8 pt-6 border-t border-dark-line">
                  <p className="t-eyebrow !text-[11px] text-dark-muted mb-2">How Seamflow fits</p>
                  <p className="text-[15px] leading-relaxed text-[#d4d4d8]">{c.copy}</p>
                  <a href={c.post.url} target="_blank" rel="noreferrer" className="inline-block mt-3 text-[13px] text-accent hover:text-white underline underline-offset-4">
                    Seamflow blog: {c.post.label} ↗
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Section>
  );
}

// ---------- 6. Group deals (were "platform deals": feedback F-051) ----------
export function platformReach(g: Group): number {
  return Math.min(100, 20 + 20 * (g.industryIds.length - 1) + 10 * (g.countries.length - 1));
}

export function PlatformDeals({ core }: { core: CoreData }) {
  const ref = useRef<HTMLElement>(null);
  const [url] = useUrlState();
  const heavy = useHeavyWhenNear(ref, !!url.group);
  const fullInds = core.industries.filter((i) => i.depth === "full");

  const top = useMemo(
    () =>
      heavy
        ? [...heavy.groups].sort((a, b) => platformReach(b) - platformReach(a) || b.nCheckers - a.nCheckers || a.name.localeCompare(b.name)).slice(0, 25)
        : [],
    [heavy],
  );
  const selected = heavy?.groups.find((g) => g.id === url.group) ?? null;
  const n3 = heavy?.groups.filter((g) => g.industryIds.length >= 3).length;
  const n5 = heavy?.groups.filter((g) => g.countries.length >= 5).length;
  const biggest = heavy ? [...heavy.groups].sort((a, b) => b.platformDealEur.mid - a.platformDealEur.mid)[0] : null;

  return (
    <Section id="groups" label="Group deals" sectionRef={ref}>
      <div className="container-x section-y">
        <SectionHeader
          eyebrow="Group deals"
          title="Parent groups where **one deal covers many checkers**"
          note={
            <>
              Seamflow's blog: large TIC groups are standardising platforms across geographies.{" "}
              <a className="underline underline-offset-2" href="https://www.seamflow.com/blog/ai-competitive-landscape-tic-five-years" target="_blank" rel="noreferrer">
                Read the post ↗
              </a>
            </>
          }
        />
        <dl className="grid grid-cols-1 md:grid-cols-3 border border-line m-0 mb-10">
          {[
            { k: "Groups spanning 3+ industries", v: formatInt(n3), tip: "Parent groups with checkers in three or more industries in this map." },
            { k: "Groups in 5+ countries", v: formatInt(n5), tip: "Parent groups with checkers in five or more countries." },
            {
              k: "Largest group deal",
              v: biggest ? formatRange(biggest.platformDealEur) : "—",
              tip: "Estimate: the group's checkers × reviewers per size band × yearly software spend per reviewer.",
              est: true,
              sub: biggest?.name,
            },
          ].map((s, i) => (
            <div key={s.k} className={cx("p-6 lg:p-8", i > 0 && "border-t md:border-t-0 md:border-l border-line")}>
              <dt className="t-eyebrow !text-[12px] text-muted flex items-center gap-2">
                {s.k}
                {s.est && <EstimateTag />}
                <InfoTip label={`About: ${s.k}`} source={core.meta.sources[0]} date={core.meta.snapshotDate}>
                  {s.tip}
                </InfoTip>
              </dt>
              <dd className="m-0 mt-4 text-ink text-[40px] lg:text-[56px] leading-none tracking-[-0.035em] font-medium">{s.v}</dd>
              {s.sub && <dd className="m-0 mt-2 text-[14px] text-muted">{s.sub}</dd>}
            </div>
          ))}
        </dl>
        {heavy ? (
          <Heatmap groups={top} industries={fullInds} checkers={heavy.checkers} selected={url.group} onRow={(g) => setUrl({ group: g.id })} />
        ) : (
          <div className="h-[400px] bg-surface border border-line" aria-busy="true" />
        )}
        <p className="mt-4 text-[13px] text-muted">
          Rows: the 25 groups that reach the most industries and countries. Shade: number of checkers. A{" "}
          <Term k="platformDeal">group deal</Term> covers all of a group's checkers.
        </p>
      </div>
      <Sheet open={!!selected} onClose={() => setUrl({ group: null })} title={selected?.name ?? ""}>
        {selected && heavy && <GroupDetail g={selected} checkers={heavy.checkers.filter((c) => c.parentGroupId === selected.id)} core={core} />}
      </Sheet>
    </Section>
  );
}

function GroupDetail({ g, checkers, core }: { g: Group; checkers: Checker[]; core: CoreData }) {
  const indName = (id: string) => core.industries.find((i) => i.id === id)?.name ?? id;
  const ptNames = [...new Set(checkers.flatMap((c) => c.productTypeIds))].map((id) => core.productTypes.find((p) => p.id === id)?.name ?? id);
  const best = [...checkers].sort((a, b) => b.targetScore - a.targetScore)[0];
  return (
    <div className="flex flex-col gap-6 text-[15px]">
      <div className="flex flex-wrap gap-2">
        <TypeTag type={g.checkerType} />
        <Tag>{SIZE_LABEL[g.sizeBand]}</Tag>
      </div>
      <dl className="grid grid-cols-2 gap-px bg-line border border-line m-0">
        <div className="bg-white p-4">
          <dt className="t-eyebrow !text-[11px] text-muted">Checkers</dt>
          <dd className="m-0 mt-1 text-ink text-[24px]">{g.nCheckers}</dd>
        </div>
        <div className="bg-white p-4">
          <dt className="t-eyebrow !text-[11px] text-muted flex gap-2 items-center">
            Group deal <EstimateTag />
          </dt>
          <dd className="m-0 mt-1 text-ink text-[18px]">{formatRange(g.platformDealEur)}</dd>
        </div>
      </dl>
      <div>
        <p className="t-eyebrow !text-[11px] text-muted mb-2">Countries ({g.countries.length})</p>
        <p className="text-ink-2">{g.countries.map(countryName).join(", ")}</p>
      </div>
      <div>
        <p className="t-eyebrow !text-[11px] text-muted mb-2">Industries ({g.industryIds.length})</p>
        <p className="text-ink-2">{g.industryIds.map(indName).join(", ")}</p>
      </div>
      <div>
        <p className="t-eyebrow !text-[11px] text-muted mb-2">Product types ({ptNames.length})</p>
        <p className="text-ink-2">{ptNames.join(", ")}</p>
      </div>
      <div>
        <p className="t-eyebrow !text-[11px] text-muted mb-2">Checkers</p>
        <ul className="list-none m-0 p-0 border border-line divide-y divide-line">
          {checkers.map((c) => (
            <li key={c.id} className="flex justify-between gap-3 px-3 py-2">
              <span className="text-ink min-w-0">{c.name}</span>
              <span className="t-mono !text-[12px] text-muted shrink-0">
                {c.country} · {c.targetScore}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {best && (
        <LinkButton
          href="/checkers"
          onClick={(e) => {
            e.preventDefault();
            const ind = best.industryIds[0];
            const pt = best.productTypeIds.find((id) => core.productTypes.find((p) => p.id === id)?.industryId === ind);
            openInExplorer(ind, pt, best.id);
          }}
        >
          Open in explorer
        </LinkButton>
      )}
    </div>
  );
}

// ---------- 7. Top checkers (was "Who to call first": feedback F-049, F-050) ----------
export function Targets({ core }: { core: CoreData }) {
  const ref = useRef<HTMLElement>(null);
  const [url] = useUrlState();
  const heavy = useHeavyWhenNear(ref);
  const groupName = (id: string) => heavy?.groups.find((g) => g.id === id)?.name ?? "—";
  const indName = (id: string) => core.industries.find((i) => i.id === id)?.name ?? id;
  const hasUk = !!heavy?.checkers.some((c) => c.ukApproved === true);

  const all = heavy?.checkers ?? [];
  const countries = [...new Set(all.map((c) => c.country))].sort((a, b) => countryName(a).localeCompare(countryName(b)));
  const filtered = all
    .filter((c) => !url.f_industry || c.industryIds.includes(url.f_industry))
    .filter((c) => !url.f_country || c.country === url.f_country)
    .filter((c) => !url.f_type || c.checkerType === url.f_type)
    .filter((c) => !url.f_size || c.sizeBand === url.f_size)
    .filter((c) => !(hasUk && url.uk === "1") || c.ukApproved === true)
    .sort((a, b) => b.targetScore - a.targetScore || a.name.localeCompare(b.name))
    .slice(0, TOP_TARGETS);
  const anyFilter = !!(url.f_industry || url.f_country || url.f_type || url.f_size || url.uk);

  const resetAll = () => setUrl({ f_industry: null, f_country: null, f_type: null, f_size: null, uk: null });

  return (
    <Section id="targets" label="Top checkers" sectionRef={ref}>
      <div className="container-x section-y">
        <SectionHeader eyebrow="Top checkers" title={`The ${TOP_TARGETS} single checkers **with the best fit**`} />
        <FilterRow>
          <FilterSelect label="Industry" value={url.f_industry ?? ""} onChange={(v) => setUrl({ f_industry: v })} options={core.industries.map((i) => ({ value: i.id, label: i.name }))} />
          <FilterSelect label="Country" value={url.f_country ?? ""} onChange={(v) => setUrl({ f_country: v })} options={countries.map((c) => ({ value: c, label: countryName(c) }))} />
          <FilterSelect label="Checker type" value={url.f_type ?? ""} onChange={(v) => setUrl({ f_type: v })} options={Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }))} />
          <FilterSelect label="Size" value={url.f_size ?? ""} onChange={(v) => setUrl({ f_size: v })} options={(["XL", "L", "M", "S", "unknown"] as const).map((s) => ({ value: s, label: SIZE_LABEL[s] }))} />
        </FilterRow>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-3 mb-6 min-h-8">
          {hasUk && (
            <label className="inline-flex items-center gap-2 text-[14px] text-ink-2 cursor-pointer">
              <input type="checkbox" checked={url.uk === "1"} onChange={() => setUrl({ uk: url.uk === "1" ? null : "1" })} className="accent-[var(--accent-strong)] w-4 h-4" />
              Only groups also on the UK register
            </label>
          )}
          {anyFilter && (
            <button type="button" onClick={resetAll} className="t-eyebrow !text-[12px] text-accent-strong hover:text-ink">
              Reset filters
            </button>
          )}
        </div>
        <div className="border border-line bg-white">
          <div className="flex flex-wrap items-baseline justify-between gap-3 px-5 lg:px-6 py-4 border-b border-line">
            <p className="text-ink text-[16px] font-medium">Top checkers</p>
            <p className="t-eyebrow !text-[12px] text-muted">{filtered.length} shown · ranked by target score</p>
          </div>
          <div aria-hidden="true" className="hidden lg:grid grid-cols-12 gap-x-6 px-6 py-3 border-b border-line t-eyebrow !text-[11px] text-muted">
            <span className="col-span-1">#</span>
            <span className="col-span-4">Checker</span>
            <span className="col-span-2">Industry</span>
            <span className="col-span-2">Country</span>
            <span className="col-span-3">Target score</span>
          </div>
          <ul className="list-none m-0 p-0 divide-y divide-line">
            {!heavy && <li className="px-6 py-8 text-muted">Loading…</li>}
            {heavy && filtered.length === 0 && (
              <li className="px-6 py-8 text-muted">
                No checkers match.{" "}
                <button type="button" className="underline" onClick={resetAll}>
                  Reset the filters
                </button>
              </li>
            )}
            {filtered.map((c, i) => (
              <TargetRow key={c.id} c={c} rank={i + 1} industry={indName(c.industryIds[0])} meta={checkerMeta(c, groupLabel(c, groupName(c.parentGroupId)))} />
            ))}
          </ul>
        </div>
        <p className="mt-6 text-[14px] text-muted prose-measure">
          Customer names aren't public, so some of these may already be customers. This list is a starting point, not a verdict.
          Seamflow's pipeline data would sharpen it in minutes.{" "}
          <a href="/method#m-score" className="underline underline-offset-2">
            How the score works
          </a>
          .
        </p>
      </div>
    </Section>
  );
}

function TargetRow({ c, rank, industry, meta }: { c: Checker; rank: number; industry: string; meta: string }) {
  const [open, setOpen] = useState(false);
  const id = `tgt-${c.id}`;
  // Same row layout as the Checkers table (feedback F-031).
  return (
    <li className={cx("ease transition-colors", open && "bg-surface")}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={id}
        className="group w-full text-left grid grid-cols-[2.5rem_1fr_1fr] lg:grid-cols-12 gap-x-4 gap-y-2 lg:gap-x-6 items-start px-5 lg:px-6 py-4 hover:bg-surface ease transition-colors"
      >
        <span className={cx("lg:col-span-1 t-mono text-muted row-span-3 lg:row-span-1", FIRST_LINE)}>{String(rank).padStart(2, "0")}</span>
        <span className="col-span-2 lg:col-span-4 min-w-0">
          <span className="block text-ink text-[17px] leading-[26px] group-hover:text-accent-strong ease transition-colors">{c.name}</span>
          <span className="block mt-1 text-[13px] text-muted">{meta}</span>
        </span>
        <span className={cx("lg:col-span-2 text-[14px] text-ink-2", FIRST_LINE)}>{industry}</span>
        <span className={cx("lg:col-span-2 text-[14px] text-ink-2", FIRST_LINE)}>{countryName(c.country)}</span>
        <span className={cx("col-span-2 col-start-2 lg:col-span-3 lg:col-start-auto gap-3", FIRST_LINE)}>
          <ScoreBar score={c.targetScore} />
          <span aria-hidden="true" className={cx("ml-auto text-muted ease transition-transform", open && "rotate-45")}>
            +
          </span>
        </span>
      </button>
      <Collapse open={open} id={id}>
        <CheckerDetail c={c} className="px-5 lg:px-6 pb-8 pt-2 lg:pl-[calc(8.33%+1.5rem)]" />
      </Collapse>
    </li>
  );
}

// ---------- Targets page: two lists, like List / Map on Checkers (feedback F-041; names F-049 to F-051) ----------
export function TargetsPage({ core }: { core: CoreData }) {
  const [url] = useUrlState();
  const wantsGroups = !url.view && (!!url.group || window.location.hash === "#groups");
  const view: "targets" | "groups" = url.view === "groups" || wantsGroups ? "groups" : "targets";
  return (
    <>
      <div className="bg-bg">
        <div className="container-x">
          <div className="border-x border-line px-5 lg:px-10 py-10 lg:py-12">
            <Toggle
              label="View"
              value={view}
              onChange={(v) => setUrl({ view: v, group: v === "groups" ? url.group : null })}
              options={[
                { value: "targets", label: `Top ${TOP_TARGETS} checkers` },
                { value: "groups", label: "Group deals" },
              ]}
            />
          </div>
        </div>
      </div>
      <FadeIn key={view}>{view === "targets" ? <Targets core={core} /> : <PlatformDeals core={core} />}</FadeIn>
    </>
  );
}
