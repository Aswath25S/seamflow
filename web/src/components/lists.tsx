// CategoryBar, ListRow, Breadcrumb, ScoreBar (ref 02).
import { useState, type ReactNode } from "react";
import { Collapse } from "./motion";
import type { ScoreFactor } from "../types";
import { cx } from "./primitives";

// ---------- CategoryBar ----------
export function CategoryBar({
  label,
  count,
  expanded,
  onToggle,
  controls,
  after,
}: {
  label: string;
  count: ReactNode;
  expanded?: boolean;
  onToggle?: () => void;
  controls?: string;
  after?: ReactNode;
}) {
  const inner = (
    <>
      <span className="flex items-center gap-4 min-w-0">
        <span className="w-[3px] h-4 bg-accent shrink-0" aria-hidden="true" />
        <span className="t-eyebrow text-white lg:truncate">{label}</span>
        {after}
      </span>
      <span className="flex items-center gap-4 shrink-0">
        <span className="t-eyebrow text-accent">{count}</span>
        {onToggle && (
          <span aria-hidden="true" className={cx("text-dark-muted ease transition-transform", expanded && "rotate-45")}>
            +
          </span>
        )}
      </span>
    </>
  );
  const cls = "w-full flex items-center justify-between gap-4 bg-black px-5 lg:px-6 min-h-14 py-3 text-left";
  if (!onToggle) return <div className={cls}>{inner}</div>;
  return (
    <button type="button" className={cx(cls, "hover:bg-[#141414] ease transition-colors")} aria-expanded={expanded} aria-controls={controls} onClick={onToggle}>
      {inner}
    </button>
  );
}

// ---------- ListRow ----------
export function ListRow({
  title,
  meta,
  action,
  onClick,
  expanded,
  controls,
  right,
  tags,
  className,
}: {
  title: ReactNode;
  meta?: ReactNode;
  action?: string;
  onClick?: () => void;
  expanded?: boolean;
  controls?: string;
  right?: ReactNode;
  tags?: ReactNode;
  className?: string;
}) {
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="t-row block group-hover:text-accent-strong ease transition-colors">{title}</span>
        {tags && <span className="flex flex-wrap gap-2 mt-3">{tags}</span>}
      </span>
      <span className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-8 lg:shrink-0 lg:justify-end">
        {meta && <span className="t-eyebrow !text-[12px] text-muted">{meta}</span>}
        {right}
        {action && (
          <span className="t-eyebrow !text-[12px] text-muted group-hover:text-ink ease transition-colors whitespace-nowrap">
            {action} <span aria-hidden="true">{expanded ? "↙" : "↗"}</span>
          </span>
        )}
      </span>
    </>
  );
  const cls = cx(
    "group w-full flex flex-col lg:flex-row lg:items-center justify-between gap-3 lg:gap-8 px-5 lg:px-6 py-5 lg:py-8 text-left",
    className,
  );
  if (!onClick) return <div className={cls}>{body}</div>;
  return (
    <button type="button" className={cx(cls, "hover:bg-surface ease transition-colors")} onClick={onClick} aria-expanded={expanded} aria-controls={controls}>
      {body}
    </button>
  );
}

/** Bordered container with hairlines between rows. */
export function RowList({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <div id={id} className={cx("border border-line border-t-0 divide-y divide-line bg-white", className)}>
      {children}
    </div>
  );
}

// ---------- Breadcrumb ----------
export function Breadcrumb({ parts }: { parts: { label: string; onClick?: () => void }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 list-none m-0 p-0 t-eyebrow !text-[12px]">
        {parts.map((p, i) => {
          const last = i === parts.length - 1;
          return (
            <li key={i} className="flex items-center gap-2">
              {i > 0 && <span className="text-line" aria-hidden="true">/</span>}
              {p.onClick && !last ? (
                <button type="button" onClick={p.onClick} className="text-muted hover:text-ink underline-offset-4 hover:underline">
                  {p.label}
                </button>
              ) : (
                <span className={last ? "text-ink" : "text-muted"} aria-current={last ? "location" : undefined}>
                  {p.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// ---------- ScoreBar ----------
export function ScoreBar({ score, breakdown, dark }: { score: number; breakdown?: ScoreFactor[]; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="w-full lg:w-[220px]">
      <div className="flex items-center gap-3">
        <span className={cx("t-mono !text-[15px] tabular-nums w-8", dark ? "text-white" : "text-ink")}>{score}</span>
        <span className={cx("relative h-[3px] flex-1", dark ? "bg-dark-line" : "bg-line")} role="img" aria-label={`Target score ${score} out of 100`}>
          <span className={cx("absolute inset-y-0 left-0", dark ? "bg-white" : "bg-black")} style={{ width: `${score}%` }} />
        </span>
      </div>
      {breakdown && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setOpen((o) => !o);
            }}
            aria-expanded={open}
            className={cx("mt-2 text-[13px] underline underline-offset-4 decoration-dotted", dark ? "text-dark-muted hover:text-white" : "text-muted hover:text-ink")}
          >
            Why this score?
          </button>
          <Collapse open={open}>
            <ScoreTable breakdown={breakdown} dark={dark} />
          </Collapse>
        </>
      )}
    </div>
  );
}

export function ScoreTable({ breakdown, dark }: { breakdown: ScoreFactor[]; dark?: boolean }) {
  const total = breakdown.reduce((s, f) => s + f.value * f.weight, 0);
  return (
    <table className={cx("w-full mt-3 text-[13px] border-collapse", dark ? "text-[#d4d4d8]" : "text-ink-2")}>
      <caption className="sr-only">Target score breakdown</caption>
      <thead>
        <tr className={cx("text-left t-eyebrow !text-[11px]", dark ? "text-dark-muted" : "text-muted")}>
          <th className="py-2 font-medium">Factor</th>
          <th className="py-2 pl-3 font-medium text-right">Value</th>
          <th className="py-2 pl-3 font-medium text-right">Weight</th>
          <th className="py-2 pl-3 font-medium text-right">Points</th>
        </tr>
      </thead>
      <tbody>
        {breakdown.map((f) => (
          <tr key={f.factor} className={cx("border-t", dark ? "border-dark-line" : "border-line")} title={f.note}>
            <td className="py-2 pr-2">
              {f.factor}
              <span className={cx("block text-[12px]", dark ? "text-dark-muted" : "text-muted")}>{f.note}</span>
            </td>
            <td className="py-2 text-right t-mono !text-[13px] align-top">{f.value}</td>
            <td className="py-2 text-right t-mono !text-[13px] align-top">×{f.weight.toFixed(2)}</td>
            <td className="py-2 text-right t-mono !text-[13px] align-top">{(f.value * f.weight).toFixed(1)}</td>
          </tr>
        ))}
        <tr className={cx("border-t", dark ? "border-dark-line" : "border-line")}>
          <td className="py-2 font-medium" colSpan={3}>
            Score
          </td>
          <td className="py-2 text-right t-mono !text-[13px] font-medium">{Math.round(total)}</td>
        </tr>
      </tbody>
    </table>
  );
}
