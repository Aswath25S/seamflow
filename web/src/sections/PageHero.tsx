// Every page after the Overview opens with the same block, as in the builder's hyphenate project
// (feedback F-002, F-008; DECISIONS D-43): the page name as a tag, a headline that states a finding
// computed from the data (never a generic title), one line of context and the snapshot.
import aboutJson from "../content/about.json";
import type { CoreData } from "../lib/data";
import { formatDate, formatEur, formatInt } from "../lib/format";
import { pageFor } from "../lib/route";
import { Accent } from "../components/primitives";
import { TOP_TARGETS } from "./Middle";
import { marketTotal } from "./Top";

import type { ReactNode } from "react";

type Head = { title: string | ReactNode; intro: string };

function plural(n: number, one: string, many: string) {
  return n === 1 ? one : many;
}

export function pageHead(path: string, core: CoreData): Head | null {
  const { meta, productTypes, assumptions } = core;
  const capMax = assumptions.capacity_pain_max_checkers;
  const compMin = assumptions.competition_pain_min_checkers;
  switch (path) {
    case "/checkers": {
      const withData = core.industries.filter((i) => i.depth !== "next").length;
      return {
        title: `**${formatInt(meta.counts.checkers)} approved checkers** in ${withData} industries, down to the product type`,
        intro: "Pick an industry, then narrow it by product type, country or checker type. Open any checker for its target score and the reasons behind it.",
      };
    }
    case "/bottlenecks": {
      const cap = productTypes.filter((p) => p.painType === "capacity").length;
      const comp = productTypes.filter((p) => p.painType === "competition").length;
      return {
        title: `${cap} product ${plural(cap, "type has", "types have")} ${capMax} or fewer approved checkers; **${comp} have ${compMin} or more**`,
        intro: "Few checkers means queues: capacity pain. Many checkers chasing the same manufacturers means competition pain. Both are reasons to review faster.",
      };
    }
    case "/targets":
      return {
        // Two lists, named for what they hold (feedback F-049 to F-051).
        title: `Two target lists: **the ${TOP_TARGETS} best-fit checkers**, and the groups where one deal covers many`,
        intro: `Top checkers ranks single organisations by target score, out of ${formatInt(meta.counts.checkers)}. Group deals ranks the ${formatInt(meta.counts.groups)} parent groups by how many industries and countries one contract would reach. Every score comes with its reasons.`,
      };
    case "/market": {
      const total = marketTotal(core);
      return {
        title: `If every approved checker bought, the market would be **about ${formatEur(total.mid)} a year**`,
        // Our model, not Seamflow's: its site publishes no prices (feedback F-059, F-067).
        intro: `Our estimate, not a published figure: Seamflow's prices aren't public. Each checker's own reviewers × a yearly software spend per reviewer, added up. With low or high assumptions it runs from ${formatEur(total.low)} to ${formatEur(total.high)}; change them below.`,
      };
    }
    case "/method":
      return {
        title: `Every number comes from **${meta.sources.length} public sources** or a labelled assumption`,
        intro: "Where the data comes from, how it was turned into product types, groups and scores, and what it can't tell you yet.",
      };
    case "/about": {
      const about = aboutJson as { name: string; role: string; roleUrl?: string; why: string };
      return {
        // The role links to its public job posting (feedback F-048).
        title: about.roleUrl ? (
          <>
            Built by {about.name} for the{" "}
            <a href={about.roleUrl} target="_blank" rel="noreferrer" className="accent-phrase underline decoration-2 underline-offset-[0.12em] hover:text-ink">
              {about.role} role<span aria-hidden="true">&nbsp;↗</span>
            </a>{" "}
            at Seamflow
          </>
        ) : (
          `Built by ${about.name} for the **${about.role}** role at Seamflow`
        ),
        intro: about.why, // the "why" paragraph lives here now (feedback F-029)
      };
    }
    default:
      return null;
  }
}

export function PageHero({ path, core }: { path: string; core: CoreData }) {
  const head = pageHead(path, core);
  if (!head) return null;
  const page = pageFor(path);
  return (
    <section aria-labelledby="page-title" className="bg-bg border-b border-line">
      <div className="container-x">
        <div className="border-x border-line px-5 lg:px-10 pt-14 lg:pt-20 pb-12 lg:pb-16">
          <span className="inline-flex items-center h-7 px-3 bg-accent-soft text-accent-strong t-eyebrow !text-[12px]">{page.label}</span>
          <h1 id="page-title" className="t-page mt-6 max-w-[22ch]">
            {typeof head.title === "string" ? <Accent text={head.title} /> : head.title}
          </h1>
          <p className="mt-6 text-[17px] lg:text-[18px] leading-relaxed text-ink-2 prose-measure">{head.intro}</p>
          <p className="mt-6 t-mono !text-[12px] text-muted uppercase tracking-[0.08em]">
            Snapshot {formatDate(core.meta.snapshotDate)} · Official public registers · Estimates labelled
          </p>
        </div>
      </div>
    </section>
  );
}

