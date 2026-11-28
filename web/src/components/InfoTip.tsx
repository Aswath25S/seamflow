// ⓘ tooltip: hover/focus on desktop, tap to toggle on touch. Shows what it is, source and date.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { formatDate } from "../lib/format";
import { GLOSSARY, type GlossaryKey } from "../lib/glossary";
import { usePresence } from "./motion";
import { cx } from "./primitives";

export interface InfoTipProps {
  children: ReactNode; // what it is
  source?: { label: string; url: string };
  date?: string;
  label?: string; // accessible name, e.g. "About approved checkers"
  dark?: boolean;
  align?: "left" | "right";
}

export function InfoTip({ children, source, date, label = "More information", dark, align = "left" }: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const tip = usePresence(open, 220);
  const id = useId();
  const wrap = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDoc = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDoc);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDoc);
    };
  }, [open]);

  return (
    <span
      ref={wrap}
      className="relative inline-flex align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onBlur={(e) => {
        if (!wrap.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          "inline-flex items-center justify-center w-[22px] h-[22px] text-[13px] leading-none ease transition-colors",
          dark ? "text-dark-muted hover:text-white" : "text-muted hover:text-ink",
        )}
      >
        ⓘ
      </button>
      {tip.mounted && (
        <span
          role="tooltip"
          id={id}
          data-shown={tip.shown || undefined}
          className={cx(
            "pop absolute z-40 top-full mt-2 w-[min(300px,calc(100vw-40px))] p-4 text-left text-[14px] leading-snug normal-case tracking-normal font-normal shadow-[0_8px_30px_rgba(0,0,0,0.12)]",
            align === "right" ? "right-0" : "left-0",
            dark ? "bg-dark-card text-[#d4d4d8] border border-dark-line" : "bg-white text-ink-2 border border-line",
          )}
        >
          <span className="block">{children}</span>
          {(source || date) && (
            <span className={cx("block mt-3 pt-3 border-t text-[12px]", dark ? "border-dark-line text-dark-muted" : "border-line text-muted")}>
              {source && (
                <a href={source.url} {...(/^https?:/.test(source.url) ? { target: "_blank", rel: "noreferrer" } : {})} className="underline underline-offset-2 hover:no-underline">
                  {source.label}
                </a>
              )}
              {source && date && " · "}
              {date && <>Snapshot {formatDate(date)}</>}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

/** A glossary word with a dotted underline and its plain meaning on hover/focus/tap. */
export function Term({ k, children, dark }: { k: GlossaryKey; children: ReactNode; dark?: boolean }) {
  return (
    <span className="inline-flex items-baseline">
      <span className="underline decoration-dotted underline-offset-4 decoration-1">{children}</span>
      <InfoTip label={`What "${typeof children === "string" ? children : k}" means`} dark={dark}>
        {GLOSSARY[k]}
      </InfoTip>
    </span>
  );
}
