// One way to show a checker's details everywhere it can be opened (feedback F-031): the score breakdown and
// the reasons side by side on white, plus the official record. First-call questions are no longer shown
// (feedback F-035, F-039); they stay in the data and the CSV.
import type { Checker } from "../types";
import { ScoreTable } from "./lists";
import { cx } from "./primitives";

export function CheckerDetail({ c, className }: { c: Checker; className?: string }) {
  return (
    <div className={cx("grid grid-cols-1 lg:grid-cols-2 gap-8", className)}>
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
        <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="inline-block mt-5 t-eyebrow !text-[12px] text-accent-strong hover:text-ink">
          Official record ↗
        </a>
      </div>
    </div>
  );
}
