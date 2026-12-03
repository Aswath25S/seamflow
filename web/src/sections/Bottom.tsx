// Sections 8–12: Market size, Charts, Method, Open questions, About + footer.
import { useMemo, useRef, useState } from "react";
import { Collapse } from "../components/motion";
import aboutJson from "../content/about.json";
import type { CoreData } from "../lib/data";
import { useHeavyWhenNear } from "../lib/data";
import { eurParts, formatDate, formatEur, formatInt, formatPct, formatRange, LEGAL_LABEL } from "../lib/format";
import { applySliders, marketModel, platformDeal, presetSliders, SLIDER_BOUNDS, type Preset, type SliderState } from "../lib/market";
import { setUrl, useUrlState } from "../lib/url";
import type { Charts as ChartsData, ChartMeta } from "../types";
import { EChart, type EChartHandle } from "../components/EChart";
import type { EChartsOption } from "echarts";
import { InfoTip } from "../components/InfoTip";
import { CategoryBar } from "../components/lists";
import { Slider, TocBox } from "../components/misc";
import { Button, Section, SectionHeader, Toggle, cx } from "../components/primitives";
import { StatCell, StatStrip } from "../components/StatStrip";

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

  return (
    <Section id="market" dark label="Market size" sectionRef={ref}>
      <div className="container-x section-y">
        <SectionHeader
          dark
          eyebrow="Market size"
          title="Move the three sliders. **The market size updates as you go.**"
          note="None of these inputs is public. Seamflow's own figures would replace them."
        />
        <div className="border border-dark-line p-6 lg:p-8 mb-px">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <span className="t-eyebrow text-dark-muted">Scenario</span>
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
              label="Reviewers per checker"
              hint="Bigger checkers have more reviewers. 1× uses our guess for each size; move it to scale every guess up or down."
              value={s.e}
              display={`${s.e.toFixed(2)}× our guess`}
              {...SLIDER_BOUNDS.e}
              onChange={(v) => setUrl({ e: String(v), p: String(s.p), s: String(s.s), preset: null })}
            />
            <Slider
              label="Yearly price per reviewer"
              hint="What a checker would pay each year for the whole suite (intake, document checks, review, reports, quoting), divided by its reviewers."
              value={s.p}
              display={formatEur(s.p)}
              {...SLIDER_BOUNDS.p}
              onChange={(v) => setUrl({ e: String(s.e), p: String(v), s: String(s.s), preset: null })}
            />
            <Slider
              label="Share Seamflow wins in 3 years"
              hint="The part of the two biggest industries Seamflow could realistically sign within three years."
              value={s.s}
              display={formatPct(s.s)}
              {...SLIDER_BOUNDS.s}
              onChange={(v) => setUrl({ e: String(s.e), p: String(s.p), s: String(v), preset: null })}
            />
          </div>
        </div>
        <StatStrip cols={4}>
          {cell("01", "Whole market, per year", result?.total, <>If every checker in <em>all {core.industries.length} industries</em> on this site bought.</>)}
          {cell("02", "Seamflow's industries", result?.core, <>Only the industries <em>Seamflow lists today</em>.</>, true)}
          {cell("03", "Beyond Seamflow's list", result?.upside, <>Other regulated products, <em>like toys and protective equipment</em>.</>)}
          {cell("04", "Realistic in 3 years", result?.slice3yr, <>Yearly value of the share won in the <em>two biggest industries</em>{sliceNames ? ` (${sliceNames})` : ""}.</>, true)}
        </StatStrip>
        <div className="grid grid-cols-1 lg:grid-cols-2 border border-dark-line border-t-0">
          <div className="p-6 lg:p-8">
            <p className="t-eyebrow text-dark-muted mb-6">By industry · mid estimate, € per year</p>
            <ul className="list-none m-0 p-0 flex flex-col gap-4">
              {result?.byIndustry.map((r) => (
                <li key={r.id} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 items-center">
                  <span className="text-white text-[15px] truncate">{r.name}</span>
                  <span className="t-mono !text-[13px] text-dark-muted text-right">
                    <span className="text-white">{formatEur(r.value.mid)}</span> · {formatRange(r.value)}
                  </span>
                  <span className="col-span-2 h-[3px] bg-dark-line relative" aria-hidden="true">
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
                    <span className="text-white text-[15px] truncate">{g.name}</span>
                  </span>
                  <span className="t-mono !text-[13px] text-dark-muted whitespace-nowrap">{formatRange(v)}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="mt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <p className="t-mono !text-[12px] text-dark-muted">
            Market = checkers × reviewers per checker × yearly price per reviewer · 3-year figure = two biggest industries × share won
          </p>
          <a href="/method#m-market" className="t-eyebrow !text-[12px] text-accent hover:text-white">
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

function ChartCell({ meta, height, option, summary, file, first }: { meta: ChartMeta; height: number; option: EChartsOption; summary: string; file: string; first?: boolean }) {
  const ref = useRef<EChartHandle>(null);
  return (
    <figure className={cx("m-0 p-5 lg:p-6 flex flex-col", !first && "border-t lg:border-t-0 lg:border-l border-line")}>
      <figcaption className="mb-4">
        <h3 className="text-ink text-[20px] lg:text-[22px] tracking-[-0.01em] leading-tight">{meta.title}</h3>
        <p className="text-[15px] text-ink-2 mt-2">{meta.takeaway}</p>
      </figcaption>
      <EChart ref={ref} height={height} option={option} label={`${meta.title}. ${summary}`} />
      <div className="mt-4 pt-4 border-t border-line flex flex-wrap items-center justify-between gap-3">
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

export function Charts(_: { core: CoreData }) {
  const ref = useRef<HTMLElement>(null);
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
              summary={`${c.painStrip.rows.filter((r) => r.painType === "capacity").length} product types in capacity pain, ${c.painStrip.rows.filter((r) => r.painType === "competition").length} in competition pain.`}
              option={{
                animation: false,
                grid: { left: 8, right: 16, top: 16, bottom: 28, containLabel: true },
                tooltip: { trigger: "item", formatter: ((p: { data: { name: string; value: [number, number] } }) => `${p.data.name}: ${p.data.value[0]} checkers`) as never },
                xAxis: { type: "value", name: "Approved checkers", nameLocation: "middle", nameGap: 24, nameTextStyle: axisText, axisLabel: axisText, splitLine: { show: false }, axisLine: { lineStyle: { color: "#e5e7eb" } } },
                yAxis: { type: "category", data: ["Competition", "Neither", "Capacity"], axisLabel: { ...axisText, color: INK }, axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: true, lineStyle: { color: "#f3f4f6" } } },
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
  { id: "m-pain", label: "Pain thresholds" },
  { id: "m-score", label: "Target score" },
  { id: "m-market", label: "Market model" },
  { id: "m-depth", label: "Depth by industry" },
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

const tableCls = "w-full border-collapse text-[15px] my-4 [&_th]:text-left [&_th]:t-eyebrow [&_th]:!text-[11px] [&_th]:text-muted [&_th]:font-medium [&_th]:py-2 [&_td]:py-3 [&_td]:pr-4 [&_td]:align-top [&_tr]:border-t [&_tr]:border-line";

export function Method({ core }: { core: CoreData }) {
  const a = core.assumptions;
  const w = a.score_weights;
  return (
    <Section id="method" label="Method, sources and limits">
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
              Pain thresholds
            </H3>
            <p>
              Capacity pain: {a.capacity_pain_max_checkers} or fewer approved checkers for a product type. Competition pain:{" "}
              {a.competition_pain_min_checkers} or more. Both apply to every product type. The thresholds live in{" "}
              <code className="t-mono">assumptions.yaml</code> and can be changed in one place.
            </p>

            <H3 id="m-score" n={5}>
              Target score
            </H3>
            <p>A weighted sum of five factors, each scored 0–100. A starting point for prioritising, not a verdict.</p>
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>Factor</th>
                  <th>Rule</th>
                  <th>Weight</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>Industry fit</td><td>Medical devices 100; every other industry 70</td><td className="t-mono">{w.industry_fit}</td></tr>
                <tr><td>Size</td><td>XL 100 · L 80 · M 55 · S 30 · unknown 45</td><td className="t-mono">{w.size}</td></tr>
                <tr><td>Pain exposure</td><td>Share of its product types with capacity or competition pain</td><td className="t-mono">{w.pain}</td></tr>
                <tr><td>Group reach</td><td>min(100, 20 + 20×(industries−1) + 10×(countries−1)) for its group</td><td className="t-mono">{w.platform_reach}</td></tr>
                <tr><td>Proximity</td><td>GB 100 · DE/FR/NL/IE 80 · rest of EU-EEA 60 · other 40</td><td className="t-mono">{w.proximity}</td></tr>
              </tbody>
            </table>

            <H3 id="m-market" n={6}>
              Market model
            </H3>
            <p className="t-mono !text-[13px] bg-surface border border-line p-4">
              industry value = Σ checkers × reviewers[size band] × yearly price per reviewer
              <br />
              total = Σ industries with data · core = Seamflow's listed industries · upside = other regulated products
              <br />
              3-year slice = (top two industries) × realistic 3-year share
              <br />
              group deal = Σ a group's checkers × reviewers[size band] × price
            </p>
            <p>
              Every output is a low–mid–high range. The price per reviewer stands for everything a checker would pay for the suite (intake,
              document checks, review, reports, quoting), divided by its reviewers: reviewer numbers are what grows with the work. Seamflow's
              real pricing model is an open question below.
            </p>
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>Assumption</th>
                  <th>Low · Mid · High</th>
                  <th>Why</th>
                </tr>
              </thead>
              <tbody>
                {(["S", "M", "L", "XL", "unknown"] as const).map((b) => (
                  <tr key={b}>
                    <td>Reviewers per checker, size {b}</td>
                    <td className="t-mono !text-[13px]">{a.experts_per_checker[b].low} · {a.experts_per_checker[b].mid} · {a.experts_per_checker[b].high}</td>
                    <td>{b === "S" ? a.rationale.experts_per_checker : ""}</td>
                  </tr>
                ))}
                <tr>
                  <td>Yearly price per reviewer</td>
                  <td className="t-mono !text-[13px]">{formatEur(a.price_per_expert_per_year_eur.low)} · {formatEur(a.price_per_expert_per_year_eur.mid)} · {formatEur(a.price_per_expert_per_year_eur.high)}</td>
                  <td>{a.rationale.price_per_expert_per_year_eur}</td>
                </tr>
                <tr>
                  <td>Realistic 3-year share</td>
                  <td className="t-mono !text-[13px]">{formatPct(a.realistic_share_3yr.low)} · {formatPct(a.realistic_share_3yr.mid)} · {formatPct(a.realistic_share_3yr.high)}</td>
                  <td>{a.rationale.realistic_share_3yr}</td>
                </tr>
              </tbody>
            </table>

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
                  <div key={k} className="flex justify-between gap-4 py-4">
                    <dt className="t-eyebrow !text-[12px] text-muted">{k}</dt>
                    <dd className="m-0 text-ink text-right break-all">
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
