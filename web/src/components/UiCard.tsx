// Dark UI-style cards on black (ref 05): code, status rows, list.
import type { ReactNode } from "react";
import { Tag, cx } from "./primitives";

function Placeholder({ w }: { w: string }) {
  return <span className="block h-[6px] bg-[#1f1f1f]" style={{ width: w }} aria-hidden="true" />;
}

export function UiCardFrame({ children, title, tag }: { children: ReactNode; title?: string; tag?: ReactNode }) {
  return (
    <div className="bg-dark-card border border-dark-line p-4 lg:p-5 h-full flex flex-col gap-4">
      {(title || tag) && (
        <div className="flex items-center justify-between gap-2">
          {title && <span className="t-mono !text-[12px] text-dark-muted">{title}</span>}
          {tag}
        </div>
      )}
      {children}
    </div>
  );
}

export function UiCardCode({ lines, title, tag }: { lines: string[]; title?: string; tag?: ReactNode }) {
  return (
    <UiCardFrame title={title} tag={tag}>
      <div className="flex flex-col gap-2">
        <Placeholder w="62%" />
        <Placeholder w="38%" />
      </div>
      <pre className="t-mono !text-[12px] lg:!text-[13px] text-[#d4d4d8] whitespace-pre-wrap break-words m-0">{lines.join("\n")}</pre>
      <div className="flex flex-col gap-2 mt-auto">
        <Placeholder w="48%" />
      </div>
    </UiCardFrame>
  );
}

export interface StatusRow {
  label: ReactNode;
  tag: string;
  active?: boolean;
  tagVariant?: "dark" | "dark-accent";
}

export function UiCardStatus({ rows, title, tag }: { rows: StatusRow[]; title?: string; tag?: ReactNode }) {
  return (
    <UiCardFrame title={title} tag={tag}>
      <ul className="flex flex-col gap-2 m-0 p-0 list-none">
        {rows.map((r, i) => (
          <li
            key={i}
            className={cx(
              "flex items-start justify-between gap-3 border px-3 py-3 text-[14px] leading-snug",
              r.active ? "border-accent text-white" : "border-dark-line text-[#d4d4d8]",
            )}
          >
            <span className="min-w-0">{r.label}</span>
            <Tag variant={r.active ? "dark-accent" : (r.tagVariant ?? "dark")} className="shrink-0 mt-px">
              {r.tag}
            </Tag>
          </li>
        ))}
      </ul>
    </UiCardFrame>
  );
}

export function UiCardList({
  items,
  title,
  tag,
}: {
  items: { label: string; value: string; tag?: ReactNode }[];
  title?: string;
  tag?: ReactNode;
}) {
  return (
    <UiCardFrame title={title} tag={tag}>
      <ul className="flex flex-col m-0 p-0 list-none">
        {items.map((it, i) => (
          <li key={i} className="flex items-center justify-between gap-3 py-2 border-b border-dark-line last:border-0">
            <span className="t-mono !text-[12px] lg:!text-[13px] text-[#d4d4d8] truncate">{it.label}</span>
            <span className="flex items-center gap-2 shrink-0">
              {it.tag}
              <span className="t-mono !text-[12px] text-dark-muted">{it.value}</span>
            </span>
          </li>
        ))}
      </ul>
    </UiCardFrame>
  );
}
