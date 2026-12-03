// Sections 8–12: Market size, Charts, Method, Open questions, About + footer.
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Collapse } from "../components/motion";
import aboutJson from "../content/about.json";
import type { CoreData } from "../lib/data";
import { useHeavyWhenNear } from "../lib/data";
import { countryName, eurParts, formatDate, formatEur, formatInt, formatPct, formatRange, LEGAL_LABEL } from "../lib/format";
import { applySliders, CORE_EXCLUDED, marketModel, platformDeal, presetSliders, SLIDER_BOUNDS, type Preset, type SliderState } from "../lib/market";
import { setUrl, useUrlState } from "../lib/url";
import type { Charts as ChartsData, ChartMeta } from "../types";
import { EChart, type EChartHandle } from "../components/EChart";
import type { EChartsOption } from "echarts";
import { InfoTip } from "../components/InfoTip";
import { CategoryBar } from "../components/lists";
import { Slider, TocBox } from "../components/misc";
import { Button, Section, SectionHeader, Toggle, cx } from "../components/primitives";
import { StatCell, StatStrip } from "../components/StatStrip";
import { marketTotal } from "./Top";

const DISCLAIMER =
  "Independent analysis by Aswath Suresh, built for his Special Projects application at Seamflow. Not affiliated with or endorsed by Seamflow. Built from public data; estimates are labelled.";

// ---------- 8. Market size, your way ----------
function readSliders(core: CoreData, url: ReturnType<typeof useUrlState>[0]): { s: SliderState; preset: Preset | null } {
  const preset = (["low", "mid", "high"] as const).find((p) => p === url.preset) ?? null;
  const base = presetSliders(core.assumptions, preset ?? "mid");
  const num = (v: string | undefined, d: number, b: { min: number; max: number }) => {
    const n = Number(v);
    return v != null && Number.isFinite(n) ? Math.min(b.max, Math.max(b.min, n)) : d;
  };
  return {
    s: { e: num(url.e, base.e, SLIDER_BOUNDS.e), p: num(url.p, base.p, SLIDER_BOUNDS.p), s: num(url.s, base.s, SLIDER_BOUNDS.s) },
    preset: url.e || url.p || url.s ? null : (preset ?? "mid"),
  };
}

export function Market({ core }: { core: CoreData }) {
  const ref = useRef<HTMLElement>(null);
  const heavy = useHeavyWhenNear(ref);
  const [url] = useUrlState();
  const { s, preset } = readSliders(core, url);
  const a = useMemo(() => applySliders(core.assumptions, s), [core.assumptions, s.e, s.p, s.s]); // eslint-disable-line react-hooks/exhaustive-deps
  const result = useMemo(() => (heavy ? marketModel(core.industries, heavy.checkers, a) : null), [heavy, core.industries, a]);
  const deals = useMemo(
    () =>
      heavy
        ? heavy.groups
            .filter((g) => g.nCheckers > 1)
            .map((g) => ({ g, v: platformDeal(g, heavy.checkers, a) }))
            .sort((x, y) => y.v.mid - x.v.mid)
            .slice(0, 5)
        : [],
    [heavy, a],
  );

  const cell = (index: string, title: string, r: { low: number; mid: number; high: number } | undefined, body: React.ReactNode, alt?: boolean) => {
    const p = eurParts(r?.mid);
    const div = p.unit === "B" ? 1e9 : p.unit === "M" ? 1e6 : p.unit === "k" ? 1e3 : 1;
    return (
      <StatCell
        index={index}
        alt={alt}
        animate={false}
        compact
        value={r ? r.mid / div : null}
        format={(v) => v.toFixed(v >= 100 ? 0 : 1).replace(/\.0$/, "")}
        prefix="€"
        unit={p.unit}
        estimate
        range={formatRange(r)}
        title={title}
        body={body}
        info={
          <InfoTip dark label={`About: ${title}`} source={{ label: "Market model (Method §6)", url: "/method#m-market" }} date={core.meta.snapshotDate} align="right">
            Estimate built from the assumptions on this page. Mid shown; low–high range underneath.
          </InfoTip>
        }
      />
    );
  };
  const maxInd = Math.max(1, ...(result?.byIndustry.map((r) => r.value.mid) ?? [1]));
  const sliceNames = result?.sliceIndustries.map((id) => core.industries.find((i) => i.id === id)?.name ?? id).join(" + ");
  // Seamflow lists 4 of the 5 industries here; "Other regulated products" is the one it doesn't (feedback F-064).
  const listed = core.industries.filter((i) => !CORE_EXCLUDED.has(i.id));
  const unlisted = core.industries.filter((i) => CORE_EXCLUDED.has(i.id));
  // The reviewers slider shows real head-counts, not a multiplier (feedback F-061): it moves the
  // medium-size guess, and the other sizes scale with it. The URL keeps the multiplier (`e`).
  const base = core.assumptions.experts_per_checker;
  const reviewers = (band: "S" | "M" | "L") => Math.round(base[band].mid * s.e);
  const changed = !!(url.preset || url.e || url.p || url.s);

  return (
    <Section id="market" dark label="Market size" sectionRef={ref}>
      <div className="container-x section-y">
        <SectionHeader
          dark
          eyebrow="Market size"
          title="Move the three sliders. **The market size updates as you go.**"
          note={
            <>
              Our estimate, not Seamflow's: Seamflow publishes no prices. It sells software that each checker's own reviewers use, so
              reviewer numbers are our yardstick for how big a customer is.{" "}
              <a href="/method#m-market" className="underline underline-offset-2 hover:text-white">
                Why reviewers
              </a>
            </>
          }
        />
        <div className="border border-dark-line p-6 lg:p-8 mb-px">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <span className="flex items-center gap-5">
              <span className="t-eyebrow text-dark-muted">Scenario</span>
              {changed && (
                <button type="button" onClick={() => setUrl({ preset: null, e: null, p: null, s: null })} className="t-eyebrow !text-[12px] text-accent hover:text-white">
                  Reset to starting guesses
                </button>
              )}
            </span>
            <Toggle
              dark
              label="Scenario presets"
              value={preset ?? ("custom" as Preset)}
              onChange={(p) => setUrl({ preset: p === "mid" ? null : p, e: null, p: null, s: null })}
              options={[
                { value: "low", label: "Low" },
                { value: "mid", label: "Mid" },
                { value: "high", label: "High" },
              ]}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
            <Slider
              label="Reviewers at a medium-sized checker"
              hint={`We size checkers by how many product types they're approved for: small 1–5, medium 6–14, large 15+. This sets the medium guess; small and large move in step (now ${reviewers("S")} and ${reviewers("L")} reviewers).`}
              value={reviewers("M")}
              display={`${reviewers("M")} reviewers`}
              min={Math.round(base.M.mid * SLIDER_BOUNDS.e.min)}
              max={Math.round(base.M.mid * SLIDER_BOUNDS.e.max)}
              step={Math.max(1, Math.round(base.M.mid * SLIDER_BOUNDS.e.step))}
              onChange={(v) => setUrl({ e: String(+(v / base.M.mid).toFixed(4)), p: String(s.p), s: String(s.s), preset: null })}
            />
            <Slider
              label="Yearly software spend, per reviewer"
              hint="What a checker would pay Seamflow in a year for the whole suite (intake, document checks, review, reports, quoting), divided by its number of reviewers."
              value={s.p}
              display={formatEur(s.p)}
              {...SLIDER_BOUNDS.p}
              onChange={(v) => setUrl({ e: String(s.e), p: String(v), s: String(s.s), preset: null })}
            />
            <Slider
              label="3-year share of the two biggest industries"
              hint={`How much of the two biggest industries here${sliceNames ? ` (${sliceNames.replace(" + ", ", ")})` : ""} Seamflow could sign within three years. It only changes "Realistic in 3 years".`}
              value={s.s}
              display={formatPct(s.s)}
              {...SLIDER_BOUNDS.s}
              onChange={(v) => setUrl({ e: String(s.e), p: String(s.p), s: String(v), preset: null })}
            />
          </div>
        </div>
        <StatStrip cols={4}>
          {cell("01", "Whole market, per year", result?.total, <>If every checker in <em>all {core.industries.length} industries</em> on this site bought.</>)}
          {cell("02", "Seamflow's industries", result?.core, <>The <em>{listed.length} industries here that Seamflow lists</em>{unlisted.length ? `: all but ${unlisted.map((i) => i.name.toLowerCase()).join(", ")}` : ""}.</>, true)}
          {cell("03", "Beyond Seamflow's list", result?.upside, <>{unlisted.map((i) => i.name).join(", ") || "Other regulated products"}, <em>like toys and protective equipment</em>: not on Seamflow's list.</>)}
          {cell("04", "Realistic in 3 years", result?.slice3yr, <>Yearly value of the share won in the <em>two biggest industries</em>{sliceNames ? ` (${sliceNames})` : ""}.</>, true)}
        </StatStrip>
        <div className="grid grid-cols-1 lg:grid-cols-2 border border-dark-line border-t-0">
          <div className="p-6 lg:p-8">
            <p className="t-eyebrow text-dark-muted mb-6">By industry · mid estimate, € per year</p>
            <ul className="list-none m-0 p-0 flex flex-col gap-4">
              {result?.byIndustry.map((r) => (
                <li key={r.id} className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-x-4 gap-y-1 sm:gap-y-2 items-center">
                  <span className="text-white text-[15px] leading-snug min-w-0">{r.name}</span>
                  <span className="t-mono !text-[13px] text-dark-muted sm:text-right">
                    <span className="text-white">{formatEur(r.value.mid)}</span> · {formatRange(r.value)}
                  </span>
                  <span className="mt-1 sm:mt-0 sm:col-span-2 h-[3px] bg-dark-line relative" aria-hidden="true">
                    <span className="absolute inset-y-0 left-0 bg-white" style={{ width: `${(r.value.mid / maxInd) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="p-6 lg:p-8 border-t lg:border-t-0 lg:border-l border-dark-line">
            <p className="t-eyebrow text-dark-muted mb-6">Top 5 group deals · € per year</p>
            <ol className="list-none m-0 p-0 border-t border-dark-line">
              {deals.map(({ g, v }, i) => (
                <li key={g.id} className="flex items-baseline justify-between gap-4 py-3 border-b border-dark-line">
                  <span className="flex gap-3 min-w-0">
                    <span className="t-mono !text-[12px] text-dark-muted">{String(i + 1).padStart(2, "0")}</span>
                    <span className="text-white text-[15px] leading-snug">{g.name}</span>
                  </span>
                  <span className="t-mono !text-[13px] text-dark-muted whitespace-nowrap">{formatRange(v)}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="mt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <p className="t-mono !text-[12px] text-dark-muted">
            Market = checkers × reviewers per checker × yearly software spend per reviewer · 3-year figure = two biggest industries × 3-year share
          </p>
          <a href="/method#m-market" className="self-start py-1.5 t-eyebrow !text-[12px] text-accent hover:text-white">
            See full method ↓
          </a>
        </div>
      </div>
    </Section>
  );
}

// ---------- 9. Charts ----------
const GREY = "#9ca3af";
const INK = "#111827";
const ACCENT = "#8FA8F5";
const ACCENT_STRONG = "#3E5FD9";
const CAPACITY = "#C2410C";
const axisText = { color: "#6b7280", fontFamily: "Geist Sans, sans-serif", fontSize: 11 };

function ChartCell({ meta, height, option, summary, file, first, howToRead }: { meta: ChartMeta; height: number; option: EChartsOption; summary: string; file: string; first?: boolean; howToRead?: string }) {
  const ref = useRef<EChartHandle>(null);
  return (
    // Four rows shared across the three charts (subgrid), so the charts, notes and Download PNG
    // buttons line up whatever the length of each title (feedback F-071).
    <figure className={cx("m-0 p-5 lg:p-6 flex flex-col lg:grid lg:grid-rows-subgrid lg:row-span-4 lg:gap-0", !first && "border-t lg:border-t-0 lg:border-l border-line")}>
      <figcaption className="mb-4">
        <h3 className="text-ink text-[20px] lg:text-[22px] tracking-[-0.01em] leading-tight">{meta.title}</h3>
        <p className="text-[15px] text-ink-2 mt-2">{meta.takeaway}</p>
      </figcaption>
      <EChart ref={ref} height={height} option={option} label={`${meta.title}. ${summary}`} />
      <p className="text-[13px] text-muted mt-2">{howToRead}</p>
      <div className="mt-4 pt-4 border-t border-line flex flex-wrap items-center justify-between gap-3 self-end">
        <p className="text-[12px] text-muted">
          Source:{" "}
          <a href={meta.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">
            {meta.source}
          </a>{" "}
          · {formatDate(meta.snapshotDate)}
        </p>
        <Button
          variant="secondary"
          className="!h-9 !px-3 !text-[11px]"
          onClick={() => {
            const url = ref.current?.getDataURL();
            if (!url) return;
            const a = document.createElement("a");
            a.href = url;
            a.download = file;
            a.click();
          }}
        >
          Download PNG
        </Button>
      </div>
    </figure>
  );
}

export function Charts({ core }: { core: CoreData }) {
  const ref = useRef<HTMLElement>(null);
  const capMax = core.assumptions.capacity_pain_max_checkers;
  const compMin = core.assumptions.competition_pain_min_checkers;
  const heavy = useHeavyWhenNear(ref);
  const c: ChartsData | undefined = heavy?.charts;
  return (
    <Section id="charts" label="Charts Seamflow could publish" sectionRef={ref}>
      <div className="container-x section-y">
        <SectionHeader
          eyebrow="For Seamflow's blog or deck"
          title="Three charts **built from public numbers**"
          note="Seamflow's blog makes its case in words. These three charts could sit next to it, each from an official public source."
        />
        {!c ? (
          <div className="h-[420px] border border-line bg-surface" aria-busy="true" />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 border border-line">
            <ChartCell
              first
              meta={c.checkersPerIndustry}
              file="checkers-per-industry.png"
              height={300}
              summary={c.checkersPerIndustry.rows.map((r) => `${r.name}: ${r.n}`).join("; ")}
              option={{
                animation: false,
                grid: { left: 8, right: 36, top: 4, bottom: 4, containLabel: true },
                xAxis: { type: "value", show: false },
                yAxis: { type: "category", inverse: true, data: c.checkersPerIndustry.rows.map((r) => r.name.replace(/ &.*$/, "").replace(/,.*$/, "")), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { ...axisText, fontSize: 12, color: INK } },
                series: [
                  {
                    type: "bar",
                    barWidth: 14,
                    data: c.checkersPerIndustry.rows.map((r, i) => ({ value: r.n, itemStyle: { color: i === 0 ? ACCENT : GREY } })),
                    label: { show: true, position: "right", ...axisText, color: INK },
                  },
                ],
              }}
            />
            <ChartCell
              meta={c.painStrip}
              file="pain-by-product-type.png"
              height={300}
              howToRead={`Each dot is one product type. Further right means more checkers are approved to certify it. Rows group them: scarce (${capMax} or fewer checkers), in between, and crowded (${compMin} or more).`}
              summary={`${c.painStrip.rows.filter((r) => r.painType === "capacity").length} product types in capacity pain, ${c.painStrip.rows.filter((r) => r.painType === "competition").length} in competition pain.`}
              option={{
                animation: false,
                grid: { left: 8, right: 16, top: 16, bottom: 28, containLabel: true },
                tooltip: { trigger: "item", formatter: ((p: { data: { name: string; value: [number, number] } }) => `${p.data.name}: ${p.data.value[0]} checkers`) as never },
                xAxis: { type: "value", name: "Approved checkers per product type", nameLocation: "middle", nameGap: 24, nameTextStyle: axisText, axisLabel: axisText, splitLine: { show: false }, axisLine: { lineStyle: { color: "#e5e7eb" } } },
                // Rows named for what they mean, with the thresholds (feedback F-065).
                yAxis: {
                  type: "category",
                  data: [`Crowded\n${compMin}+ checkers`, "In between", `Scarce\n≤${capMax} checkers`],
                  axisLabel: { ...axisText, color: INK, lineHeight: 15, align: "right" },
                  axisLine: { show: false },
                  axisTick: { show: false },
                  splitLine: { show: true, lineStyle: { color: "#f3f4f6" } },
                },
                series: [
                  {
                    type: "scatter",
                    symbolSize: 10,
                    data: c.painStrip.rows.map((r, i) => ({
                      name: r.name,
                      value: [r.nCheckers, r.painType === "competition" ? 0 : r.painType === "none" ? 1 : 2],
                      symbolOffset: [0, ((i % 5) - 2) * 3],
                      itemStyle: { color: r.painType === "capacity" ? CAPACITY : r.painType === "competition" ? ACCENT_STRONG : GREY, opacity: 0.85 },
                    })),
                  },
                ],
              }}
            />
            <ChartCell
              meta={c.concentration}
              file="market-concentration.png"
              height={300}
              summary={`The top 10 groups hold ${formatPct(c.concentration.rows.at(-1)?.cumulativeShare ?? 0)} of all checker entities.`}
              option={{
                animation: false,
                grid: { left: 8, right: 8, top: 16, bottom: 8, containLabel: true },
                xAxis: { type: "category", data: c.concentration.rows.map((_, i) => String(i + 1)), axisLabel: axisText, axisTick: { show: false }, axisLine: { lineStyle: { color: "#e5e7eb" } } },
                yAxis: { type: "value", max: 1, axisLabel: { ...axisText, formatter: (v: number) => formatPct(v) }, splitLine: { lineStyle: { color: "#f3f4f6" } } },
                tooltip: { trigger: "axis" },
                series: [
                  { type: "bar", name: "Share", barWidth: "55%", data: c.concentration.rows.map((r) => r.share), itemStyle: { color: GREY } },
                  { type: "line", name: "Cumulative", data: c.concentration.rows.map((r) => r.cumulativeShare), symbol: "rect", symbolSize: 5, lineStyle: { color: ACCENT_STRONG, width: 2 }, itemStyle: { color: ACCENT_STRONG } },
                ],
              }}
            />
          </div>
        )}
      </div>
    </Section>
  );
}

// ---------- 10. Method ----------
const TOC = [
  { id: "m-sources", label: "Data sources" },
  { id: "m-industries", label: "How industries and product types were built" },
  { id: "m-groups", label: "How parent groups and checker types were built" },
  { id: "m-pain", label: "Scarce and crowded" },
  { id: "m-score", label: "Target score" },
  { id: "m-market", label: "Market model" },
  { id: "m-depth", label: "Industries covered" },
  { id: "m-limits", label: "Known gaps and limits" },
  { id: "m-posts", label: "Seamflow posts used for framing" },
];

function H3({ id, n, children }: { id: string; n: number; children: React.ReactNode }) {
  return (
    <h3 id={id} className="text-ink text-[24px] lg:text-[30px] tracking-[-0.02em] leading-tight mt-16 first:mt-0 mb-5 scroll-mt-24 flex gap-4 items-baseline">
      <span className="t-mono text-muted !text-[14px]">{String(n).padStart(2, "0")}</span>
      {children}
    </h3>
  );
}

/** A table column's text moved under the row name on phones (final check, D-55). */
function Why({ children }: { children: ReactNode }) {
  return <span className="sm:hidden block mt-1 text-[13px] text-muted">{children}</span>;
}
const tableCls = "w-full border-collapse text-[15px] my-4 [&_th]:text-left [&_th]:t-eyebrow [&_th]:!text-[11px] [&_th]:text-muted [&_th]:font-medium [&_th]:py-2 [&_th]:whitespace-nowrap [&_th]:pr-3 [&_td]:py-3 [&_td]:pr-4 [&_td]:align-top [&_tr]:border-t [&_tr]:border-line";

const SIZE_WORD = { S: "small", M: "medium", L: "large", XL: "very large", unknown: "size-unknown" } as const;
const pct = (x: number) => `${Math.round(x * 100)}%`;

export function Method({ core }: { core: CoreData }) {
  const ref = useRef<HTMLElement>(null);
  const heavy = useHeavyWhenNear(ref);
  const a = core.assumptions;
  const w = a.score_weights;
  const total = marketTotal(core);
  // A worked example from the real data: the top-ranked checker (feedback F-066).
  const example = useMemo(
    () => (heavy ? [...heavy.checkers].sort((x, y) => y.targetScore - x.targetScore || x.name.localeCompare(y.name))[0] : null),
    [heavy],
  );
  return (
    <Section id="method" label="Method, sources and limits" sectionRef={ref}>
      <div className="container-x section-y">
        <SectionHeader eyebrow="Method, sources & limits" title="How the numbers were made, **and what they can't tell you**" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-24">
              <TocBox items={TOC} />
            </div>
          </div>
          <div className="lg:col-span-8 prose-measure text-ink-2 [&_p]:mb-4 [&_p]:leading-relaxed">
            <H3 id="m-sources" n={1}>
              Data sources
            </H3>
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>Source</th>
                  <th>What we took</th>
                  <th>Accessed</th>
                </tr>
              </thead>
              <tbody>
                {core.meta.sources.map((s) => (
                  <tr key={s.url}>
                    <td>
                      <a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                        {s.label}
                      </a>
                    </td>
                    <td>Organisation name, official number, country, scope.</td>
                    <td className="t-mono !text-[13px] whitespace-nowrap">{s.accessed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>Only organisations are stored: names, official ID numbers, countries and links. No names, emails or phone numbers of individuals, even where a register lists them.</p>

            <H3 id="m-industries" n={2}>
              How industries and product types were built
            </H3>
            <p>
              Each EU product law maps to exactly one industry. Within an industry, the official scope codes a checker is approved for are
              grouped by hand into at most 12 plain-English product types. Codes that don't fit a type are logged and counted, not dropped
              silently.
            </p>

            <H3 id="m-groups" n={3}>
              How parent groups and checker types were built
            </H3>
            <p>
              Each checker is matched to a parent group: an exact name pattern first, then a close fuzzy match, otherwise it is its own group.
              Every multi-entity group is reviewed by hand. A <strong className="font-medium text-ink">global group</strong> is present in 5 or
              more countries (or is a known multinational testing group); <strong className="font-medium text-ink">regional</strong> means 2–4
              countries; a <strong className="font-medium text-ink">specialist</strong> works in one country and one industry.
            </p>

            <H3 id="m-pain" n={4}>
              Scarce and crowded thresholds
            </H3>
            <p>
              Scarce (capacity pain): {a.capacity_pain_max_checkers} or fewer approved checkers for a product type. Crowded (competition pain):{" "}
              {a.competition_pain_min_checkers} or more. Both apply to every product type. The thresholds live in{" "}
              <code className="t-mono">assumptions.yaml</code> and can be changed in one place.
            </p>

            {/* §5 and §6 in plain words first, formulas last (feedback F-066). */}
            <H3 id="m-score" n={5}>
              Target score
            </H3>
            <p>
              Every checker gets a score from 0 to 100 for how good a first target it looks, using public data only. It is a starting point
              for deciding who to call, not a verdict. It adds up five things. Each is scored 0–100, then weighted:
            </p>
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>Factor</th>
                  <th className="hidden sm:table-cell">The question it answers</th>
                  <th>How it's scored</th>
                  <th>Weight</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                  ["Industry fit", "Is it in Seamflow's lead industry?", "Medical devices 100, any other industry 70", w.industry_fit],
                  ["Size", "How big is it?", "Large 80, medium 55, small 30, unknown 45 (very large would be 100)", w.size],
                  ["Bottleneck exposure", "Are its product types short of checkers, or crowded with them?", "The share of its product types that are scarce or crowded", w.pain],
                  ["Group reach", "Would one deal with its group cover more?", "20 for one industry in one country, plus 20 per extra industry and 10 per extra country, up to 100", w.platform_reach],
                  ["Proximity", "How easy is it to visit from London?", "UK 100; Germany, France, Netherlands, Ireland 80; rest of the EU/EEA 60; elsewhere 40", w.proximity],
                  ] as const
                ).map(([factor, question, how, weight]) => (
                  <tr key={factor}>
                    <td>
                      {factor}
                      <Why>{question}</Why>
                    </td>
                    <td className="hidden sm:table-cell">{question}</td>
                    <td>{how}</td>
                    <td className="t-mono">{pct(weight)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {example && (
              <>
                <p>
                  <strong className="font-medium text-ink">Example:</strong> {example.name} ({countryName(example.country)}) is ranked first
                  and scores {example.targetScore}:
                </p>
                <table className={tableCls}>
                  <thead>
                    <tr>
                      <th>Factor</th>
                      <th>Score</th>
                      <th>× Weight</th>
                      <th>= Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {example.scoreBreakdown.map((f) => (
                      <tr key={f.factor}>
                        <td>
                          {f.factor}
                          <span className="block text-[13px] text-muted">{f.note}</span>
                        </td>
                        <td className="t-mono !text-[13px]">{f.value}</td>
                        <td className="t-mono !text-[13px]">{pct(f.weight)}</td>
                        <td className="t-mono !text-[13px]">{(f.value * f.weight).toFixed(1)}</td>
                      </tr>
                    ))}
                    <tr>
                      <td className="text-ink font-medium">Target score</td>
                      <td />
                      <td />
                      <td className="t-mono !text-[13px] text-ink font-medium">{example.targetScore}</td>
                    </tr>
                  </tbody>
                </table>
              </>
            )}

            <H3 id="m-market" n={6}>
              Market model
            </H3>
            <p>
              No one publishes the size of this market, and Seamflow publishes no prices, so this is our own estimate. Seamflow sells
              software to a checker; the checker's own reviewers use it and keep the certification decision. Seamflow supplies no reviewers.
              So we size each checker by its reviewers: the more reviewers, the more assessments, and the more the software is worth to it.
              Seamflow also reports its results per assessment and per team ("25.7% higher assessment throughput per team",{" "}
              <a href="https://www.seamflow.com/" target="_blank" rel="noreferrer" className="underline underline-offset-2">
                seamflow.com
              </a>
              ). The estimate is built in four steps:
            </p>
            <ol className="list-decimal pl-5 flex flex-col gap-3 mb-4">
              <li>
                <strong className="font-medium text-ink">Count the checkers</strong> in each industry, from the EU register:{" "}
                {formatInt(core.meta.counts.checkers)} in all.
              </li>
              <li>
                <strong className="font-medium text-ink">Estimate each checker's reviewers from its size.</strong> Reviewer numbers aren't
                public either, so size comes from how many product types a checker is approved for: 1–5 is small, 6–14 medium, 15 or more
                large. A mid guess is {a.experts_per_checker.S.mid} reviewers for a small checker, {a.experts_per_checker.M.mid} for a medium
                one and {a.experts_per_checker.L.mid} for a large one.
              </li>
              <li>
                <strong className="font-medium text-ink">Multiply by a yearly software spend per reviewer</strong>: what a checker would pay
                in a year for the whole suite (intake, document checks, review, reports, quoting), divided by its reviewers. Mid guess:{" "}
                {formatEur(a.price_per_expert_per_year_eur.mid)}. A medium checker is then {a.experts_per_checker.M.mid} ×{" "}
                {formatEur(a.price_per_expert_per_year_eur.mid)} = {formatEur(a.experts_per_checker.M.mid * a.price_per_expert_per_year_eur.mid)}{" "}
                a year.
              </li>
              <li>
                <strong className="font-medium text-ink">Add it up.</strong> All checkers together give the whole market: about{" "}
                {formatInt(Math.round(total.mid / a.price_per_expert_per_year_eur.mid))} reviewers × {formatEur(a.price_per_expert_per_year_eur.mid)} ={" "}
                {formatEur(total.mid)} a year. "Seamflow's industries" counts only the industries Seamflow lists. "Realistic in 3 years" takes a{" "}
                {formatPct(a.realistic_share_3yr.mid)} share of the two biggest industries. A group deal adds up one parent group's checkers.
              </li>
            </ol>
            <p>
              Every number comes as a low–mid–high range. If Seamflow prices per assessment or per site rather than by team size, the
              yardstick would change; that is the second open question below.
            </p>
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>Assumption</th>
                  <th>Low · Mid · High</th>
                  <th className="hidden sm:table-cell">Why</th>
                </tr>
              </thead>
              <tbody>
                {(["S", "M", "L", "XL", "unknown"] as const).map((b) => (
                  <tr key={b}>
                    <td>
                      Reviewers at a {SIZE_WORD[b]} checker
                      {b === "S" && <Why>{a.rationale.experts_per_checker}</Why>}
                    </td>
                    <td className="t-mono !text-[13px] whitespace-nowrap">{a.experts_per_checker[b].low} · {a.experts_per_checker[b].mid} · {a.experts_per_checker[b].high}</td>
                    <td className="hidden sm:table-cell">{b === "S" ? a.rationale.experts_per_checker : ""}</td>
                  </tr>
                ))}
                <tr>
                  <td>
                    Yearly software spend, per reviewer
                    <Why>{a.rationale.price_per_expert_per_year_eur}</Why>
                  </td>
                  <td className="t-mono !text-[13px] whitespace-nowrap">{formatEur(a.price_per_expert_per_year_eur.low)} · {formatEur(a.price_per_expert_per_year_eur.mid)} · {formatEur(a.price_per_expert_per_year_eur.high)}</td>
                  <td className="hidden sm:table-cell">{a.rationale.price_per_expert_per_year_eur}</td>
                </tr>
                <tr>
                  <td>
                    3-year share of the two biggest industries
                    <Why>{a.rationale.realistic_share_3yr}</Why>
                  </td>
                  <td className="t-mono !text-[13px] whitespace-nowrap">{formatPct(a.realistic_share_3yr.low)} · {formatPct(a.realistic_share_3yr.mid)} · {formatPct(a.realistic_share_3yr.high)}</td>
                  <td className="hidden sm:table-cell">{a.rationale.realistic_share_3yr}</td>
                </tr>
              </tbody>
            </table>
            <p className="t-mono !text-[12px] text-muted">
              Formulas: industry = Σ its checkers × reviewers[size] × spend per reviewer · whole market = Σ industries · 3-year figure =
              two biggest industries × 3-year share · group deal = Σ the group's checkers × reviewers[size] × spend per reviewer
            </p>

            <H3 id="m-depth" n={7}>
              Industries covered
            </H3>
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>Industry</th>
                  <th>Legal status</th>
                  <th>Checkers</th>
                </tr>
              </thead>
              <tbody>
                {core.industries.map((i) => (
                  <tr key={i.id}>
                    <td>{i.name}</td>
                    <td>{LEGAL_LABEL[i.legallyRequired]}</td>
                    <td className="t-mono !text-[13px]">{formatInt(i.nCheckers)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <H3 id="m-limits" n={8}>
              Known gaps and limits
            </H3>
            <ul className="list-disc pl-5 flex flex-col gap-2 mb-4">
              <li>Registers can lag reality.</li>
              <li>Scope codes were translated into plain product types by hand.</li>
              <li>Sizes are banded estimates.</li>
              <li>Prices are assumptions.</li>
              <li>There is no customer data.</li>
              <li>
                Not covered: management systems, food safety, automotive, aerospace & defence and AI assurance. Their checkers are
                listed by national accreditation bodies and type-approval authorities rather than one EU register, and weren't collected
                for this snapshot.
              </li>
              <li>This is a one-time snapshot, taken {formatDate(core.meta.snapshotDate)}.</li>
            </ul>

            <H3 id="m-posts" n={9}>
              Seamflow posts used for framing
            </H3>
            <ul className="list-none p-0 flex flex-col gap-2 mb-4">
              {core.meta.seamflowPosts.map((p) => (
                <li key={p.url}>
                  <a href={p.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                    {p.label}
                  </a>
                </li>
              ))}
            </ul>
            <p className="text-[14px] text-muted">People interviewed on Seamflow's blog, and their employers, are not customers. The posts are used for framing only.</p>
          </div>
        </div>
      </div>
    </Section>
  );
}

// ---------- 11. Open questions ----------
export function OpenQuestions({ core }: { core: CoreData }) {
  const [open, setOpen] = useState<number | null>(null);
  const qs = core.openQuestions;
  return (
    <Section id="questions" label="Open questions">
      <div className="container-x section-y">
        <SectionHeader eyebrow="Open questions" title="What would make this **sharper**" note="Each one replaces an assumption with a fact." />
        <CategoryBar label="Open questions" count={`${qs.length} questions`} />
        <ul className="list-none m-0 p-0 border border-line border-t-0 divide-y divide-line">
          {qs.map((q, i) => {
            const isOpen = open === i;
            return (
              <li key={q.question} className={cx("ease transition-colors", isOpen && "bg-surface")}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`oq-${i}`}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="group w-full flex flex-col lg:flex-row lg:items-center justify-between gap-3 lg:gap-8 px-5 lg:px-6 py-5 lg:py-8 text-left"
                >
                  <span className="t-row group-hover:text-accent-strong ease transition-colors">{q.question}</span>
                  <span className="t-eyebrow !text-[12px] text-muted whitespace-nowrap">
                    Why it matters <span aria-hidden="true">{isOpen ? "−" : "+"}</span>
                  </span>
                </button>
                <Collapse open={isOpen} id={`oq-${i}`}>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 px-5 lg:px-6 pb-8 text-[15px] text-ink-2">
                    <div>
                      <p className="t-eyebrow !text-[11px] text-muted mb-2">Why it matters</p>
                      <p>{q.whyItMatters}</p>
                    </div>
                    <div>
                      <p className="t-eyebrow !text-[11px] text-muted mb-2">What would settle it</p>
                      <p>{q.whatWouldSettleIt}</p>
                    </div>
                  </div>
                </Collapse>
              </li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
}

// ---------- 12. About + footer ----------
interface About {
  name: string;
  role: string;
  why: string;
  email: string;
  linkedin: string;
  github?: string;
  site: string;
}

export function AboutSection() {
  const about = aboutJson as About;
  // The "why" text sits under the page title (PageHero); this section is contact only (feedback F-029).
  const rows: [string, string, string | null][] = [
    ["Name", about.name, null],
    ["Email", about.email, about.email ? `mailto:${about.email}` : null],
    ["LinkedIn", about.linkedin.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), about.linkedin || null],
    ["GitHub", (about.github ?? "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), about.github || null],
    ["Portfolio", about.site.replace(/^https?:\/\//, ""), about.site],
  ];
  return (
    <Section id="about" label="Contact">
      <div className="container-x">
        <div className="grid grid-cols-1 lg:grid-cols-12 border-x border-line">
          <div className="lg:col-span-7 px-5 lg:px-10 py-14 lg:py-20 lg:border-r border-line">
            <p className="t-eyebrow text-muted mb-5">Contact</p>
            <dl className="m-0 divide-y divide-line border-y border-line text-[16px]">
              {rows
                .filter(([, v]) => !!v)
                .map(([k, v, href]) => (
                  <div key={k} className="flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-4 py-4">
                    <dt className="t-eyebrow !text-[12px] text-muted">{k}</dt>
                    <dd className="m-0 text-ink sm:text-right break-words min-w-0">
                      {href ? (
                        <a href={href} {...(/^https?:/.test(href) ? { target: "_blank", rel: "noreferrer" } : {})} className="underline underline-offset-4 hover:text-accent-strong">
                          {v}
                        </a>
                      ) : (
                        v
                      )}
                    </dd>
                  </div>
                ))}
            </dl>
          </div>
          <div className="lg:col-span-5 px-5 lg:px-10 py-14 lg:py-20 border-t lg:border-t-0 border-line">
            <p className="t-eyebrow text-muted mb-5">Disclaimer</p>
            <p className="text-[15px] leading-relaxed text-ink-2">{DISCLAIMER}</p>
          </div>
        </div>
      </div>
    </Section>
  );
}

export function Footer({ snapshot }: { snapshot?: string }) {
  return (
    <footer className="border-t border-line">
      <div className="container-x">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-x border-line text-[13px] text-muted">
          <div className="p-5 lg:p-8">
            <p className="text-ink font-semibold tracking-[0.16em] text-[13px] mb-3">TIC MARKET MAP</p>
            <p>Built in 3 days with Claude Code · $0 spend · public data only</p>
          </div>
          <div className="p-5 lg:p-8 border-t md:border-t-0 md:border-l border-line">
            <p className="t-eyebrow !text-[11px] mb-3">Sources</p>
            <p>
              Official public registers. Full list in{" "}
              <a href="/method#m-sources" className="underline underline-offset-2 hover:text-ink">
                Method
              </a>
              .
            </p>
          </div>
          <div className="p-5 lg:p-8 border-t lg:border-t-0 lg:border-l border-line">
            <p className="t-eyebrow !text-[11px] mb-3">Snapshot</p>
            <p>{snapshot ? formatDate(snapshot) : "—"} · one-off, not live</p>
          </div>
          <div className="p-5 lg:p-8 border-t md:border-l lg:border-t-0 border-line">
            <p className="t-eyebrow !text-[11px] mb-3">Disclaimer</p>
            <p>{DISCLAIMER}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
