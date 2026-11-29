// The one dropdown style for filters (feedback F-030): equal cells in a row, a small label, the value and
// a visible arrow. Used by Targets and the Checkers page.
import type { ReactNode } from "react";
import { cx } from "./primitives";

export function FilterRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("grid grid-cols-2 lg:grid-cols-4 gap-px bg-line border border-line", className)}>{children}</div>;
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel = "All",
}: {
  label: string;
  value: string;
  onChange: (v: string | null) => void;
  options: { value: string; label: string }[];
  allLabel?: string;
}) {
  return (
    <label className="relative flex flex-col bg-white hover:bg-surface ease transition-colors cursor-pointer">
      <span className="t-eyebrow !text-[11px] text-muted px-4 pt-3">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value || null)}
        className="h-11 pl-4 pr-10 bg-transparent text-ink text-[15px] outline-none appearance-none cursor-pointer truncate"
      >
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <span aria-hidden="true" className="pointer-events-none absolute right-4 bottom-3.5 text-muted text-[12px]">
        ▾
      </span>
    </label>
  );
}
