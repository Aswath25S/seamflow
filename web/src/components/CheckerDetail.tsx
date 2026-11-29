// One way to show a checker's details everywhere it can be opened (feedback F-031): the score breakdown,
// the reasons and the first-call questions, side by side on white, plus the official record.
import type { Checker } from "../types";
import { ScoreTable } from "./lists";
import { cx } from "./primitives";

export function CheckerDetail({ c, className }: { c: Checker; className?: string }) {
  return (
    <div className={cx("grid grid-cols-1 lg:grid-cols-3 gap-8", className)}>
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
        <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="inline-block mt-5 t-eyebrow !text-[12px] text-accent-strong hover:text-ink">
          Official record ↗
        </a>
      </div>
    </div>
  );
}
