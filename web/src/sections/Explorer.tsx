// Section 4: Explorer. Industry -> product type -> checker in three clicks or fewer.
// URL state: ?industry=…&product=…&checker=…&q=…
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Collapse, FadeIn } from "../components/motion";
import type { CoreData } from "../lib/data";
import { useHeavyWhenNear } from "../lib/data";
import { countryName, formatDate, formatInt, formatRange, groupLabel, plural } from "../lib/format";
import { scrollToId, setUrl, useUrlState } from "../lib/url";
import type { Checker, Group, Industry, ProductType } from "../types";
import { EChart } from "../components/EChart";
import { InfoTip, Term } from "../components/InfoTip";
import { Breadcrumb, CategoryBar, ListRow, RowList, ScoreBar, ScoreTable } from "../components/lists";
import { DepthTag, EstimateTag, LegalTag, PainTag, Section, SectionHeader, Tag, Toggle, TypeTag, cx } from "../components/primitives";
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
  const pt = core.productTypes.find((p) => p.id === url.product && p.industryId === ind?.id);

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

  const crumbs = [
    { label: "All industries", onClick: () => openIndustry(null) },
    ...(ind ? [{ label: ind.name, onClick: () => openProduct(null) }] : []),
    ...(pt ? [{ label: pt.name }] : []),
  ];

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
            <Breadcrumb parts={crumbs} />
            <div className="flex flex-col gap-px">
              {industries.map((i) => {
                const open = i.id === url.industry;
                const panelId = `ind-panel-${i.id}`;
                return (
                  <div key={i.id}>
                    <CategoryBar
                      label={i.name}
                      count={i.depth === "next" ? "Next step" : plural(i.nCheckers, "checker")}
                      expanded={open}
                      controls={panelId}
                      onToggle={() => openIndustry(open ? null : i.id)}
                    />
                    <Collapse open={open} id={panelId}>
                      <IndustrySummary ind={i} date={core.meta.snapshotDate} />
                      {i.depth === "full" && !pt && (
                        <FadeIn key="products">
                          <ProductList
                            pts={sortProductTypes(core.productTypes.filter((p) => p.industryId === i.id))}
                            onOpen={openProduct}
                          />
                        </FadeIn>
                      )}
                      {i.depth === "full" && pt && (
                        <FadeIn key={`checkers-${pt.id}`}>
                          <CheckerList
                            pt={pt}
                            checkers={heavy?.checkers ?? null}
                            groupName={groupName}
                            openId={url.checker}
                            onBack={() => openProduct(null)}
                          />
                        </FadeIn>
                      )}
                      {i.depth === "count" && <CountOnly ind={i} />}
                      {i.depth === "next" && <NextStep ind={i} />}
                    </Collapse>
                  </div>
                );
              })}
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
          <DepthTag depth={ind.depth} />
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

// ---------- level 2: product types ----------
function ProductList({ pts, onOpen }: { pts: ProductType[]; onOpen: (id: string) => void }) {
  return (
    <RowList>
      {pts.map((p) => (
        <ListRow
          key={p.id}
          title={p.name}
          meta={
            <>
              {plural(p.nCheckers, "checker")} · {p.legalBasis}
            </>
          }
          right={<PainTag pain={p.painType} />}
          action="View checkers"
          onClick={() => onOpen(p.id)}
        />
      ))}
    </RowList>
  );
}

// ---------- level 3: checkers ----------
function CheckerList({
  pt,
  checkers,
  groupName,
  openId,
  onBack,
}: {
  pt: ProductType;
  checkers: Checker[] | null;
  groupName: (id: string) => string;
  openId?: string;
  onBack: () => void;
}) {
  const list = useMemo(
    () => (checkers ?? []).filter((c) => c.productTypeIds.includes(pt.id)).sort((a, b) => b.targetScore - a.targetScore),
    [checkers, pt.id],
  );
  return (
    <div className="border border-line border-t-0 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 lg:px-6 py-4 border-b border-line">
        <button type="button" onClick={onBack} className="t-eyebrow !text-[12px] text-accent-strong hover:text-ink">
          ← Back to product types
        </button>
        <span className="flex items-center gap-3 t-eyebrow !text-[12px] text-muted">
          {pt.name} · {plural(pt.nCheckers, "checker")} <PainTag pain={pt.painType} />
        </span>
      </div>
      {!checkers ? (
        <p className="px-6 py-8 text-muted">Loading checkers…</p>
      ) : list.length === 0 ? (
        <p className="px-6 py-8 text-muted">
          No checkers match.{" "}
          <button type="button" onClick={onBack} className="underline">
            Back to all product types
          </button>
        </p>
      ) : (
        <ul className="list-none m-0 p-0 divide-y divide-line">
          {list.map((c) => (
            <CheckerRow key={c.id} c={c} groupName={groupName(c.parentGroupId)} startOpen={c.id === openId} />
          ))}
        </ul>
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
  return (
    <li ref={li} className={cx("ease transition-colors", open && "bg-surface")}>
      <div className="flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-8 px-5 lg:px-6 py-5 lg:py-7">
        <button type="button" onClick={toggle} aria-expanded={open} aria-controls={panelId} className="group text-left flex-1 min-w-0">
          <span className="t-row block group-hover:text-accent-strong ease transition-colors">{c.name}</span>
          <span className="t-eyebrow !text-[12px] text-muted block mt-2">
            {countryName(c.country)}
            {groupLabel(c, groupName) && <> · {groupLabel(c, groupName)}</>}
            {c.nbNumber && <> · NB {c.nbNumber}</>}
          </span>
          <span className="flex flex-wrap gap-2 mt-3">
            <TypeTag type={c.checkerType} />
            <LegalTag legal={c.legallyRequired ? "yes" : "no"} />
            {c.ukApproved === true && (
              <span title="Its parent group also has a body on the UK conformity-assessment register for this industry">
                <Tag variant="accent">UK</Tag>
              </span>
            )}
          </span>
        </button>
        <div className="flex items-center gap-6 lg:shrink-0">
          <ScoreBar score={c.targetScore} />
          <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="t-eyebrow !text-[12px] text-muted hover:text-ink whitespace-nowrap">
            Official record ↗
          </a>
        </div>
      </div>
      <Collapse open={open} id={panelId}>
        <div className="px-5 lg:px-6 pb-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div>
            <p className="t-eyebrow !text-[11px] text-muted mb-2">Why this score</p>
            <ScoreTable breakdown={c.scoreBreakdown} />
          </div>
          <div>
            <p className="t-eyebrow !text-[11px] text-muted mb-3">Reasons</p>
            <ul className="list-none m-0 p-0 flex flex-col gap-3 text-[15px] text-ink-2">
              {c.scoreReasons.map((r) => (
                <li key={r} className="border-l-2 border-line pl-3">
                  {r}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="t-eyebrow !text-[11px] text-muted mb-3">First-call questions</p>
            <ol className="list-none m-0 p-0 flex flex-col gap-3 text-[15px] text-ink-2">
              {c.firstCallQuestions.map((q, i) => (
                <li key={q} className={cx("border-l-2 pl-3", i === 0 ? "border-accent-strong" : "border-line")}>
                  {q}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Collapse>
    </li>
  );
}

// ---------- COUNT ONLY / NEXT STEP ----------
function CountOnly({ ind }: { ind: Industry }) {
  const rows = ind.countBreakdown ?? [];
  return (
    <div className="border border-line border-t-0 bg-white px-5 lg:px-6 py-6">
      <p className="text-[15px] text-ink-2 prose-measure">
        <strong className="font-medium text-ink">Count only.</strong> These certificates are{" "}
        <Term k="voluntary">voluntary</Term> and issued under{" "}
        <Term k="accreditation">accreditation</Term>, not product law, so there is no EU-wide list of product scopes to break down.
        Counts below come from national accreditation bodies.
      </p>
      {rows.length > 0 && (
        <table className="mt-6 w-full max-w-xl border-collapse text-[15px]">
          <thead>
            <tr className="t-eyebrow !text-[11px] text-muted text-left">
              <th className="py-2 font-medium">Country</th>
              <th className="py-2 font-medium">Scheme</th>
              <th className="py-2 font-medium text-right">Checkers</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.country}-${r.scheme}`} className="border-t border-line">
                <td className="py-3">{countryName(r.country)}</td>
                <td className="py-3">{r.scheme}</td>
                <td className="py-3 text-right t-mono">{formatInt(r.n)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function NextStep({ ind }: { ind: Industry }) {
  return (
    <div className="border border-line border-t-0 border-dashed bg-white px-5 lg:px-6 py-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div>
        <p className="t-eyebrow !text-[11px] text-muted mb-2">Data needed</p>
        <p className="text-[15px] text-ink-2">{ind.nextStep?.dataNeeded ?? "—"}</p>
      </div>
      <div>
        <p className="t-eyebrow !text-[11px] text-muted mb-2">Where it lives</p>
        <p className="text-[15px] text-ink-2">
          {ind.nextStep?.whereItLives ?? "—"}
          {ind.nextStep?.url && (
            <>
              {" "}
              <a href={ind.nextStep.url} target="_blank" rel="noreferrer" className="underline">
                Source ↗
              </a>
            </>
          )}
        </p>
      </div>
    </div>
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
        Tiles are clickable. Dashed tiles are NEXT STEP industries: no data yet, so no number. Snapshot {formatDate(date)}.
      </p>
    </div>
  );
}
