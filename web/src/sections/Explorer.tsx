// Checkers page: industry tabs, product-type buttons and one ranked table (feedback F-027).
// Industry -> product type -> checker in three clicks or fewer.
// URL state: ?industry=…&product=…&checker=…&q=…
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckerDetail } from "../components/CheckerDetail";
import { Collapse, FadeIn } from "../components/motion";
import type { CoreData } from "../lib/data";
import { useHeavyWhenNear } from "../lib/data";
import { countryName, formatDate, formatInt, formatRange, groupLabel, plural } from "../lib/format";
import { scrollToId, setUrl, useUrlState } from "../lib/url";
import type { Checker, Group, Industry, ProductType } from "../types";
import { EChart } from "../components/EChart";
import { InfoTip, Term } from "../components/InfoTip";
import { ScoreBar } from "../components/lists";
import { EstimateTag, LegalTag, Section, SectionHeader, Tag, Toggle, TypeTag, cx } from "../components/primitives";
import { SearchBox } from "../components/SearchBox";

const depthOrder = { full: 0, count: 1, next: 2 } as const;

export function sortIndustries(inds: Industry[]): Industry[] {
  return [...inds].sort((a, b) => depthOrder[a.depth] - depthOrder[b.depth] || (b.nCheckers ?? 0) - (a.nCheckers ?? 0));
}

export function sortProductTypes(pts: ProductType[]): ProductType[] {
  const rank = (p: ProductType) => (p.painType === "capacity" ? 0 : 1);
  return [...pts].sort((a, b) => rank(a) - rank(b) || a.nCheckers - b.nCheckers || a.name.localeCompare(b.name));
}

export function Explorer({ core }: { core: CoreData }) {
  const ref = useRef<HTMLElement>(null);
  const [url] = useUrlState();
  const heavy = useHeavyWhenNear(ref, !!(url.checker || url.product || url.q));
  const [view, setView] = useState<"list" | "map">("list");
  const [mapBy, setMapBy] = useState<"checkers" | "market">("checkers");

  const industries = useMemo(() => sortIndustries(core.industries), [core.industries]);
  const groupById = useMemo(() => new Map((heavy?.groups ?? []).map((g) => [g.id, g])), [heavy]);
  const groupName = useCallback((id: string) => groupById.get(id)?.name ?? "—", [groupById]);

  const ind = industries.find((i) => i.id === url.industry);
  const active = ind ?? industries[0]; // the first industry is open until one is chosen
  const pt = core.productTypes.find((p) => p.id === url.product && p.industryId === active.id);
  const activePts = sortProductTypes(core.productTypes.filter((p) => p.industryId === active.id));

  const openIndustry = (id: string | null) => setUrl({ industry: id, product: null, checker: null });
  const openProduct = (id: string | null) => setUrl({ product: id, checker: null });

  function pick(r: { kind: "checker"; item: Checker } | { kind: "group"; item: Group }) {
    if (r.kind === "group") {
      setUrl({ group: r.item.id });
      scrollToId("groups");
      return;
    }
    const c = r.item;
    const industryId = c.industryIds[0];
    const productId = c.productTypeIds.find((id) => core.productTypes.find((p) => p.id === id)?.industryId === industryId) ?? null;
    setUrl({ industry: industryId, product: productId, checker: c.id, q: null });
    setView("list");
  }

  return (
    <Section id="explore" label="Explorer" sectionRef={ref}>
      <div className="container-x section-y">
        <SectionHeader
          eyebrow="Explore"
          title="Every industry, every product type, every checker"
          right={
            <SearchBox
              checkers={heavy?.checkers ?? null}
              groups={heavy?.groups ?? null}
              query={url.q ?? ""}
              onQuery={(q) => setUrl({ q })}
              onPick={pick}
              groupName={groupName}
            />
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <Toggle
            label="Overview"
            value={view}
            onChange={setView}
            options={[
              { value: "list", label: "List" },
              { value: "map", label: "Map" },
            ]}
          />
          {view === "map" && (
            <Toggle
              label="Size tiles by"
              value={mapBy}
              onChange={setMapBy}
              options={[
                { value: "checkers", label: "By checkers" },
                { value: "market", label: "By market estimate" },
              ]}
            />
          )}
        </div>

        {view === "map" ? (
          <IndustryTreemap
            industries={industries}
            by={mapBy}
            selected={url.industry}
            date={core.meta.snapshotDate}
            onPick={(id) => {
              openIndustry(id);
              setView("list");
            }}
          />
        ) : (
          <>
            {/* Industries as tabs, then one table of checkers filtered by product type (feedback F-027):
                no dropdown inside a dropdown. */}
            <div role="tablist" aria-label="Industries" className="grid grid-cols-2 lg:grid-cols-5 gap-px bg-line border border-line">
              {industries.map((i) => {
                const selected = i.id === active.id;
                return (
                  <button
                    key={i.id}
                    type="button"
                    role="tab"
                    id={`tab-${i.id}`}
                    aria-selected={selected}
                    aria-controls="industry-panel"
                    onClick={() => openIndustry(i.id)}
                    className={cx(
                      "text-left px-4 lg:px-5 py-4 ease transition-colors [&:last-child:nth-child(odd)]:col-span-2 lg:[&:last-child:nth-child(odd)]:col-span-1",
                      selected ? "bg-black text-white" : "bg-white text-ink hover:bg-surface",
                    )}
                  >
                    <span className="block text-[15px] lg:text-[16px] font-medium leading-snug">{i.name}</span>
                    <span className={cx("block mt-1 t-mono !text-[12px]", selected ? "text-accent" : "text-muted")}>{plural(i.nCheckers, "checker")}</span>
                  </button>
                );
              })}
            </div>
            <div id="industry-panel" role="tabpanel" aria-labelledby={`tab-${active.id}`}>
              <FadeIn key={active.id}>
                <IndustrySummary ind={active} date={core.meta.snapshotDate} />
                <ProductButtons pts={activePts} total={active.nCheckers ?? 0} selected={pt?.id ?? null} onPick={openProduct} />
                <CheckerTable
                  key={`${active.id}-${pt?.id ?? "all"}`}
                  ind={active}
                  pt={pt ?? null}
                  checkers={heavy?.checkers ?? null}
                  groupName={groupName}
                  openId={url.checker}
                />
              </FadeIn>
            </div>
          </>
        )}
      </div>
    </Section>
  );
}

// ---------- industry summary ----------
function IndustrySummary({ ind, date }: { ind: Industry; date: string }) {
  const rules = ind.upcomingRules.filter((r) => r.verified);
  return (
    <div className="border border-line border-t-0 bg-surface px-5 lg:px-6 py-6 lg:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7">
        <p className="text-ink text-[18px] lg:text-[20px] leading-snug">{ind.plainDescription}</p>
        <p className="text-[14px] text-muted mt-2">Includes: {ind.subSectors.join(" · ")}</p>
        <div className="flex flex-wrap gap-2 mt-4">
          <LegalTag legal={ind.legallyRequired} />
        </div>
      </div>
      <dl className="lg:col-span-5 grid grid-cols-2 gap-px bg-line border border-line m-0 self-start">
        <div className="bg-white p-4">
          <dt className="t-eyebrow !text-[11px] text-muted">
            <Term k="parentGroup">Groups</Term>
          </dt>
          <dd className="m-0 mt-2 text-ink text-[24px] tracking-tight">{formatInt(ind.nGroups)}</dd>
        </div>
        <div className="bg-white p-4">
          <dt className="t-eyebrow !text-[11px] text-muted flex flex-wrap items-center gap-2">
            Market <EstimateTag />
          </dt>
          <dd className="m-0 mt-2 text-ink text-[18px] lg:text-[20px] tracking-tight flex items-center gap-1">
            {formatRange(ind.marketEstimateEur)}
            <InfoTip source={{ label: "Assumptions (Method §6)", url: "/method#m-market" }} date={date} label="About this market estimate" align="right">
              Estimate: this industry's checkers × experts per size band × price per expert per year. Low–high range.
            </InfoTip>
          </dd>
        </div>
        {rules.length > 0 && (
          <div className="bg-white p-4 col-span-2">
            <dt className="t-eyebrow !text-[11px] text-muted">Upcoming rule changes</dt>
            {rules.map((r) => (
              <dd key={r.text} className="m-0 mt-2 text-[14px] text-ink-2">
                <span className="t-mono !text-[12px] text-muted mr-2">{formatDate(r.date)}</span>
                <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                  {r.text}
                </a>
              </dd>
            ))}
          </div>
        )}
        <div className="bg-white p-4 col-span-2 text-[13px] text-muted flex items-center gap-1">
          Sources:{" "}
          {ind.sources.length
            ? ind.sources.map((s) => (
                <span key={s.url} className="inline-flex items-center">
                  {s.label}
                  <InfoTip source={s} date={s.accessed} label={`Source: ${s.label}`} align="right">
                    Official register this industry's counts come from.
                  </InfoTip>
                </span>
              ))
            : "none yet"}
        </div>
      </dl>
    </div>
  );
}

// ---------- product types: one row of buttons (F-027) ----------
const PAIN_DOT = { capacity: "var(--capacity)", competition: "var(--competition)", none: "#c4c9d4" } as const;

function ProductButtons({ pts, total, selected, onPick }: { pts: ProductType[]; total: number; selected: string | null; onPick: (id: string | null) => void }) {
  const chip = (active: boolean) =>
    cx(
      "inline-flex items-center gap-2 h-9 px-3 border text-[14px] ease transition-colors",
      active ? "bg-black text-white border-black" : "bg-white text-ink border-line hover:border-ink",
    );
  return (
    <div className="border border-line border-t-0 bg-white px-5 lg:px-6 py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 mb-3">
        <p className="t-eyebrow !text-[11px] text-muted">Product types</p>
        <p className="text-[12px] text-muted flex flex-wrap gap-x-4">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="w-2 h-2" style={{ background: PAIN_DOT.capacity }} /> Scarce: few checkers
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="w-2 h-2" style={{ background: PAIN_DOT.competition }} /> Crowded: many checkers
          </span>
        </p>
      </div>
      <div role="group" aria-label="Product types" className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={!selected} onClick={() => onPick(null)} className={chip(!selected)}>
          All <span className="t-mono !text-[12px] opacity-70">{formatInt(total)}</span>
        </button>
        {pts.map((p) => (
          <button key={p.id} type="button" aria-pressed={selected === p.id} onClick={() => onPick(p.id)} className={chip(selected === p.id)}>
            <span aria-hidden="true" className="w-2 h-2 shrink-0" style={{ background: PAIN_DOT[p.painType] }} />
            {p.name}
            <span className="t-mono !text-[12px] opacity-70">{formatInt(p.nCheckers)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- checkers: one table, ranked by target score (F-027) ----------
const FIRST_ROWS = 25;

function CheckerTable({
  ind,
  pt,
  checkers,
  groupName,
  openId,
}: {
  ind: Industry;
  pt: ProductType | null;
  checkers: Checker[] | null;
  groupName: (id: string) => string;
  openId?: string;
}) {
  const list = useMemo(
    () =>
      (checkers ?? [])
        .filter((c) => (pt ? c.productTypeIds.includes(pt.id) : c.industryIds.includes(ind.id)))
        .sort((a, b) => b.targetScore - a.targetScore || a.name.localeCompare(b.name)),
    [checkers, pt, ind.id],
  );
  const openIndex = openId ? list.findIndex((c) => c.id === openId) : -1;
  const [showAll, setShowAll] = useState(false);
  const shown = showAll || openIndex >= FIRST_ROWS ? list : list.slice(0, FIRST_ROWS);
  return (
    <div id="checker-table" className="border border-line border-t-0 bg-white">
      <div className="flex flex-wrap items-baseline justify-between gap-3 px-5 lg:px-6 py-4 border-b border-line">
        <p className="text-ink text-[16px] font-medium">
          {pt ? pt.name : `All ${ind.name.toLowerCase()} checkers`}
        </p>
        <p className="t-eyebrow !text-[12px] text-muted">
          {plural(list.length, "checker")} · ranked by target score
        </p>
      </div>
      <div aria-hidden="true" className="hidden lg:grid grid-cols-12 gap-6 px-6 py-3 border-b border-line t-eyebrow !text-[11px] text-muted">
        <span className="col-span-6">Checker</span>
        <span className="col-span-2">Country</span>
        <span className="col-span-2">Type</span>
        <span className="col-span-2">Target score</span>
      </div>
      {!checkers ? (
        <p className="px-6 py-8 text-muted">Loading checkers…</p>
      ) : list.length === 0 ? (
        <p className="px-6 py-8 text-muted">No checkers for this product type.</p>
      ) : (
        <ul className="list-none m-0 p-0 divide-y divide-line">
          {shown.map((c) => (
            <CheckerRow key={c.id} c={c} groupName={groupName(c.parentGroupId)} startOpen={c.id === openId} />
          ))}
        </ul>
      )}
      {list.length > shown.length && (
        <button type="button" onClick={() => setShowAll(true)} className="w-full border-t border-line px-6 py-4 t-eyebrow !text-[12px] text-accent-strong hover:bg-surface ease transition-colors">
          Show all {formatInt(list.length)} checkers
        </button>
      )}
    </div>
  );
}

export function CheckerRow({ c, groupName, startOpen }: { c: Checker; groupName: string; startOpen?: boolean }) {
  const [open, setOpen] = useState(!!startOpen);
  const li = useRef<HTMLLIElement>(null);
  const panelId = `chk-${c.id}`;
  useEffect(() => {
    if (startOpen) {
      setOpen(true);
      li.current?.scrollIntoView({ block: "center" });
    }
  }, [startOpen]);
  const toggle = () => {
    setOpen((o) => !o);
    setUrl({ checker: open ? null : c.id });
  };
  const group = groupLabel(c, groupName);
  return (
    <li ref={li} className={cx("ease transition-colors", open && "bg-surface")}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="group w-full text-left grid grid-cols-1 lg:grid-cols-12 gap-2 lg:gap-6 items-center px-5 lg:px-6 py-4 hover:bg-surface ease transition-colors"
      >
        <span className="lg:col-span-6 min-w-0">
          <span className="block text-ink text-[17px] group-hover:text-accent-strong ease transition-colors">{c.name}</span>
          <span className="block mt-1 text-[13px] text-muted">
            {[group, c.nbNumber && `NB ${c.nbNumber}`].filter(Boolean).join(" · ") || "Independent"}
          </span>
        </span>
        <span className="lg:col-span-2 text-[14px] text-ink-2">{countryName(c.country)}</span>
        <span className="lg:col-span-2 flex flex-wrap gap-2">
          <TypeTag type={c.checkerType} />
          {c.ukApproved === true && (
            <span title="Its parent group also has a body on the UK conformity-assessment register for this industry">
              <Tag variant="accent">UK</Tag>
            </span>
          )}
        </span>
        <span className="lg:col-span-2 flex items-center gap-3">
          <ScoreBar score={c.targetScore} />
          <span aria-hidden="true" className={cx("text-muted ease transition-transform", open && "rotate-45")}>
            +
          </span>
        </span>
      </button>
      <Collapse open={open} id={panelId}>
        <CheckerDetail c={c} className="px-5 lg:px-6 pb-8 pt-2" />
      </Collapse>
    </li>
  );
}

// ---------- MAP view ----------
function IndustryTreemap({
  industries,
  by,
  selected,
  date,
  onPick,
}: {
  industries: Industry[];
  by: "checkers" | "market";
  selected?: string;
  date: string;
  onPick: (id: string) => void;
}) {
  const sized = industries.filter((i) => i.depth !== "next");
  const values = sized.map((i) => (by === "checkers" ? (i.nCheckers ?? 0) : (i.marketEstimateEur?.mid ?? 0)));
  const minNext = Math.max(1, Math.min(...values.filter((v) => v > 0)) * 0.5);
  const data = industries.map((i) => {
    const next = i.depth === "next";
    const v = next ? minNext : by === "checkers" ? (i.nCheckers ?? 0) : (i.marketEstimateEur?.mid ?? 0);
    const label = next ? "Next step" : by === "checkers" ? plural(i.nCheckers, "checker") : formatRange(i.marketEstimateEur);
    const isSel = i.id === selected;
    const shade = ["#1f2937", "#374151", "#4b5563", "#6b7280", "#9ca3af"][Math.min(4, sized.indexOf(i))] ?? "#9ca3af";
    return {
      id: i.id,
      name: i.name,
      value: v,
      label: { formatter: `{n|${i.name}}\n{v|${label}}` },
      itemStyle: next
        ? { color: "#ffffff", borderColor: "#9ca3af", borderType: "dashed" as const, borderWidth: 1 }
        : { color: isSel ? "#8FA8F5" : shade, borderColor: "#ffffff", borderWidth: 2 },
      ...(next ? { label: { formatter: `{nd|${i.name}}\n{vd|${label}}` } } : {}),
    };
  });
  const summary = sized.map((i, k) => `${i.name}: ${by === "checkers" ? formatInt(values[k]) + " checkers" : formatRange(i.marketEstimateEur)}`).join("; ");
  return (
    <div className="border border-line">
      <EChart
        height={460}
        label={`Treemap of industries sized by ${by === "checkers" ? "number of checkers" : "market estimate"}. ${summary}.`}
        onClick={(p) => {
          const d = p.data as { id?: string } | undefined;
          if (d?.id) onPick(d.id);
        }}
        option={{
          animation: false,
          tooltip: { show: false },
          series: [
            {
              type: "treemap",
              roam: false,
              nodeClick: false,
              breadcrumb: { show: false },
              width: "100%",
              height: "100%",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              label: {
                show: true,
                position: "insideTopLeft",
                padding: 12,
                rich: {
                  n: { color: "#fff", fontSize: 15, fontFamily: "Geist Sans, sans-serif", lineHeight: 22 },
                  v: { color: "rgba(255,255,255,.7)", fontSize: 12, fontFamily: "Geist Mono, monospace", lineHeight: 18 },
                  nd: { color: "#6b7280", fontSize: 13, fontFamily: "Geist Sans, sans-serif", lineHeight: 20 },
                  vd: { color: "#9ca3af", fontSize: 11, fontFamily: "Geist Mono, monospace", lineHeight: 16 },
                },
              },
              itemStyle: { gapWidth: 0 },
              data,
            },
          ],
        }}
      />
      <p className="px-4 py-3 border-t border-line text-[13px] text-muted">
        Tiles are clickable. Snapshot {formatDate(date)}.
      </p>
    </div>
  );
}
