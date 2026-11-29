// Overview page (D-42): Hero, Key numbers, How to read this, Start with an industry.
import { useRef } from "react";
import type { CoreData } from "../lib/data";
import { useHeavyWhenNear } from "../lib/data";
import { eurParts, formatDate, formatInt, formatRange } from "../lib/format";
import { add, ZERO } from "../lib/market";
import type { Range } from "../types";
import { ConnectedPanels } from "../components/ConnectedPanels";
import { InfoTip, Term } from "../components/InfoTip";
import { FindingFigure } from "../components/FindingFigure";
import { Accent, Eyebrow, LinkButton, Section, SectionHeader, Tag, cx } from "../components/primitives";
import { sortIndustries } from "./Explorer";
import { StatCell, StatStrip } from "../components/StatStrip";
import { UiCardCode, UiCardList, UiCardStatus } from "../components/UiCard";

export function marketTotal(core: CoreData): Range {
  return core.industries
    .filter((i) => i.depth !== "next" && i.marketEstimateEur)
    .reduce((s, i) => add(s, i.marketEstimateEur!), ZERO);
}

// ---------- 1. Hero ----------
/** Label colour of a finding card (feedback F-014): orange for a capacity bottleneck, the accent otherwise. */
function findingColor(f: { deepLink: string; eyebrow: string }): string {
  return /bottleneck/i.test(f.eyebrow) ? "var(--capacity)" : "var(--accent-strong)";
}

const TWO_MINUTES = [
  { href: "/checkers", n: "01", label: "Every industry, product type and checker" },
  { href: "/pain", n: "02", label: "Where the pain is: queues and crowding" },
  { href: "/targets#groups", n: "03", label: "The biggest group-wide platform deals" },
  { href: "/targets", n: "04", label: "Who to call first, and what to ask" },
];

export function Hero({ core }: { core: CoreData }) {
  const date = formatDate(core.meta.snapshotDate);
  return (
    <section id="top" aria-label="Introduction" className="bg-bg">
      <div className="container-x pb-16 lg:pb-24">
        <div className="grid grid-cols-4 lg:grid-cols-12 border-x border-line">
          <div className="col-span-4 lg:col-span-7 lg:border-r border-line px-5 lg:px-10 pt-14 lg:pt-24 pb-12 lg:pb-20">
            <Eyebrow className="mb-6">Independent analysis · Data snapshot {date}</Eyebrow>
            <h1 className="t-display">
              <Accent text="Every certifier Seamflow could sell to — **by industry, product and group.**" />
            </h1>
            <p className="mt-8 text-[18px] lg:text-[20px] leading-relaxed text-ink-2 prose-measure">
              A map of the organisations approved to test, inspect and certify products in Europe, built from official public
              registers, with the numbers behind where to sell next.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row items-stretch sm:items-center [&>*+*]:-mt-px sm:[&>*+*]:mt-0 sm:[&>*+*]:-ml-px">
              <LinkButton href="/checkers" variant="primary">
                Explore the map
              </LinkButton>
              <LinkButton href="/method" variant="secondary">
                How this was built
              </LinkButton>
            </div>
          </div>
          <div className="col-span-4 lg:col-span-5 border-t lg:border-t-0 border-line flex flex-col">
            <h2 className="sr-only">Go straight to</h2>
            <div aria-hidden="true" className="pt-8 lg:pt-[118px]" />
            <ol className="list-none m-0 p-0 border-t border-line divide-y divide-line">
              {TWO_MINUTES.map((it) => (
                <li key={it.href}>
                  <a href={it.href} className="group flex items-baseline gap-4 px-5 lg:px-8 py-5 hover:bg-surface ease transition-colors">
                    <span className="t-mono text-muted">{it.n}</span>
                    <span className="text-ink text-[18px] lg:text-[20px] leading-snug flex-1 group-hover:text-accent-strong ease transition-colors">
                      {it.label}
                    </span>
                    <span aria-hidden="true" className="text-muted group-hover:text-ink">
                      ↗
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <h2 className="sr-only">Four findings</h2>
        {/* Four across only from 1400 px; below that two by two, so titles stay short (feedback F-021). */}
        <ul className="grid grid-cols-1 sm:grid-cols-2 wide:grid-cols-4 border border-line list-none m-0 p-0 mb-0">
          {core.findings.map((f, i) => (
            <li key={i} className={cx("flex flex-col border-line", i > 0 && "border-t sm:border-t-0", i % 2 === 1 && "sm:border-l", i >= 2 && "sm:border-t wide:border-t-0", i === 2 && "wide:border-l")}>
              <FindingFigure finding={f} core={core} label={String(i + 1).padStart(2, "0")} />
              <div className="p-5 lg:p-6 flex flex-col flex-1">
                <p className="t-eyebrow !text-[12px] flex items-center gap-2" style={{ color: findingColor(f) }}>
                  <span aria-hidden="true" className="w-2 h-2 shrink-0" style={{ background: findingColor(f) }} />
                  {f.eyebrow}
                </p>
                <h3 className="text-ink text-[22px] lg:text-[24px] leading-tight tracking-[-0.01em] mt-3">{f.headline}</h3>
                <p className="text-[15px] leading-snug text-ink-2 mt-3">{f.body}</p>
                <a href={f.deepLink} className="mt-auto pt-6 t-eyebrow !text-[12px] text-accent-strong hover:text-ink self-start">
                  See it <span aria-hidden="true">↗</span>
                </a>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ---------- 2. Key numbers ----------
export function KeyNumbers({ core }: { core: CoreData }) {
  const { meta } = core;
  const date = meta.snapshotDate;
  const src = meta.sources[0];
  const total = marketTotal(core);
  const mid = eurParts(total.mid);
  const tip = (text: string, estimate = false) => (
    <InfoTip dark source={estimate ? { label: "Assumptions (Method §6)", url: "/method#m-market" } : src} date={date} label={`About: ${text}`} align="right">
      {text}
    </InfoTip>
  );
  const divisor = mid.unit === "B" ? 1e9 : mid.unit === "M" ? 1e6 : mid.unit === "k" ? 1e3 : 1;
  return (
    <Section id="numbers" dark label="Key numbers">
      <div className="container-x section-y">
        <SectionHeader
          dark
          eyebrow="The market at a glance"
          title="What the public registers show"
          note={<>Counted from official registers on {formatDate(date)}. Estimates are labelled.</>}
        />
        <StatStrip cols={5}>
          <StatCell index="01" value={meta.counts.checkers} title="Approved checkers" body={<>Organisations <em>found in the registers</em> for the industries in this map.</>} info={tip("Checkers with at least one active notification or accreditation in scope, counted from the registers.")} />
          <StatCell alt index="02" value={meta.counts.productTypes} title="Product types" body={<>What checkers are approved to certify, <em>like lifts, implants or gas appliances</em>.</>} info={tip("Product families checkers are approved for, grouped from official scope codes (at most 12 per industry).")} />
          <StatCell index="03" value={meta.counts.groups} title="Parent groups" body={<>Owners behind the checkers: <em>one deal can cover many</em>.</>} info={tip("Companies owning one or more checkers. Independent checkers count as their own group.")} />
          <StatCell alt index="04" value={meta.counts.industries} title="Industries covered" body={<>Where the EU lists every approved checker: <em>machinery, energy, electrical, medical</em> and more.</>} info={tip("Industries with checker-level data from NANDO. Industries without public data are not shown (Method §8).")} />
          <StatCell
            index="05"
            value={total.mid / divisor}
            format={(v) => v.toFixed(mid.unit === "B" ? 1 : 0)}
            prefix="€"
            unit={mid.unit}
            estimate
            range={formatRange(total)}
            title="Market estimate, per year"
            body={<>Reviewers × price, <em>from labelled assumptions</em> you can change on the <a href="/market" className="underline underline-offset-2 hover:text-white">Market page</a>.</>}
            info={tip("Estimate: Σ checkers × experts per size band × price per expert per year. Mid shown; low–high underneath.", true)}
          />
        </StatStrip>
      </div>
    </Section>
  );
}

// ---------- 3. How to read this ----------
export function HowToRead({ core }: { core: CoreData }) {
  const ref = useRef<HTMLElement>(null);
  const heavy = useHeavyWhenNear(ref);
  const ind = core.industries.find((i) => i.id === "medical") ?? core.industries[0];
  const pts = core.productTypes.filter((p) => p.industryId === ind.id).sort((a, b) => a.nCheckers - b.nCheckers);
  const tightest = pts[0];
  const shownPts = [...pts.slice(0, 1), ...[...pts].reverse().slice(0, 5)].slice(0, 6);
  const laws = [...new Set(pts.map((p) => p.legalBasis))];

  const checkersInInd = heavy?.checkers.filter((c) => c.industryIds.includes(ind.id)) ?? [];
  const top = [...checkersInInd].sort((a, b) => b.targetScore - a.targetScore)[0];
  const rank = top && heavy ? [...heavy.checkers].sort((a, b) => b.targetScore - a.targetScore).findIndex((c) => c.id === top.id) + 1 : 0;
  const group = top && heavy?.groups.find((g) => g.id === top.parentGroupId);
  const groupBig = heavy ? [...heavy.groups].sort((a, b) => b.platformDealEur.mid - a.platformDealEur.mid)[0] : undefined;
  const g = group && group.nCheckers > 1 ? group : groupBig;

  return (
    <Section id="how" dark label="How to read this" sectionRef={ref}>
      <div className="container-x section-y">
        <SectionHeader dark eyebrow="How to read this" title="From industry to **the organisation to call**" />
        <ConnectedPanels
          panels={[
            {
              title: "Industry",
              body: "Start with an industry. Each one shows how deep the data goes and whether certificates are legally required.",
              card: (
                <UiCardCode
                  title="industry.json"
                  tag={<Tag variant="dark-accent">Live</Tag>}
                  lines={[
                    `industry: "${ind.name}"`,
                    `  law: [${laws.map((l) => `"${l}"`).join(", ")}]`,
                    `  checkers: ${formatInt(ind.nCheckers)}`,
                    `  depth: ${ind.depth === "full" ? "FULL DETAIL" : ind.depth === "count" ? "COUNT ONLY" : "NEXT STEP"}`,
                  ]}
                />
              ),
            },
            {
              title: "Product type",
              body: "Each industry splits into product types. Few checkers means queues; many means competition.",
              card: (
                <UiCardList
                  title="product_types"
                  tag={<Tag variant="dark">{pts.length} types</Tag>}
                  items={shownPts.map((p) => ({
                    label: p.name,
                    value: String(p.nCheckers),
                    tag: p.id === tightest?.id ? <Tag variant="dark-accent">Capacity</Tag> : undefined,
                  }))}
                />
              ),
            },
            {
              title: "Checker",
              body: "Each product type lists its approved checkers, with a target score and the questions to ask.",
              card: (
                <UiCardStatus
                  title="checker"
                  tag={<Tag variant="dark">Ready</Tag>}
                  rows={
                    top
                      ? [
                          { label: top.name, tag: top.legallyRequired ? "Legally required" : "Voluntary" },
                          { label: heavy?.groups.find((x) => x.id === top.parentGroupId)?.name ?? "—", tag: top.checkerType === "global_group" ? "Global group" : top.checkerType === "regional" ? "Regional" : "Specialist" },
                          { label: `Target score ${top.targetScore}`, tag: rank <= 15 ? "Top 15" : `#${rank}`, active: true },
                        ]
                      : [
                          { label: "Loading…", tag: "—" },
                          { label: "Loading…", tag: "—" },
                          { label: "Loading…", tag: "—", active: true },
                        ]
                  }
                />
              ),
            },
            {
              title: "Parent group",
              body: "Checkers roll up into groups. One platform deal can cover every checker a group owns.",
              card: (
                <UiCardCode
                  title="group.json"
                  tag={<Tag variant="dark">Estimate</Tag>}
                  lines={
                    g
                      ? [
                          `group: "${g.name}"`,
                          `  checkers: ${g.nCheckers}`,
                          `  industries: ${g.industryIds.length}`,
                          `  countries: ${g.countries.length}`,
                          `  platform_deal: ${formatRange(g.platformDealEur)}`,
                        ]
                      : ["group: …"]
                  }
                />
              ),
            },
          ]}
        />
        <p className="mt-10 text-[15px] leading-relaxed text-dark-muted prose-measure">
          <span className="text-white">Badges: </span>
          legal status says whether a certificate is{" "}
          <Term k="legallyRequired" dark>
            legally required
          </Term>{" "}
          or{" "}
          <Term k="voluntary" dark>
            voluntary
          </Term>
          ; type says whether a checker belongs to a <span className="text-white">global group</span>, a{" "}
          <span className="text-white">regional</span> group or is a <span className="text-white">specialist</span>.
        </p>
      </div>
    </Section>
  );
}

// ---------- 4. Start with an industry (D-42) ----------
// The explorer has its own page now; one click here opens an industry there, so any checker is still
// three clicks from the landing page (SPEC 1: industry → product type → checker).
export function IndustryLinks({ core }: { core: CoreData }) {
  const inds = sortIndustries(core.industries);
  return (
    <Section id="industries" label="Start with an industry">
      <div className="container-x section-y">
        <SectionHeader
          eyebrow="Start with an industry"
          title="Open an industry, **then a product type, then a checker**"
          note={<>Each opens the explorer on that industry.</>}
        />
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-px bg-line border border-line list-none m-0 p-0">
          {inds.map((i) => (
            <li key={i.id} className="bg-white sm:[&:last-child:nth-child(odd)]:col-span-2 lg:[&:last-child:nth-child(odd)]:col-span-1">
              <a href={`/checkers?industry=${i.id}`} className="group flex flex-col h-full p-5 lg:p-6 hover:bg-surface ease transition-colors">
                <span className="flex items-start justify-between gap-3">
                  <span className="text-ink text-[18px] lg:text-[20px] leading-snug group-hover:text-accent-strong ease transition-colors">{i.name}</span>
                  <span aria-hidden="true" className="text-muted group-hover:text-ink">
                    ↗
                  </span>
                </span>
                <span className="mt-auto pt-6 flex flex-col gap-1 whitespace-nowrap">
                  <span className="t-mono !text-[13px] text-ink">{i.nCheckers != null ? `${formatInt(i.nCheckers)} checkers` : "—"}</span>
                  <span className="t-mono !text-[13px] text-muted">{i.nProductTypes != null ? `${i.nProductTypes} product types` : ""}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
