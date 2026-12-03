// Slider, TocBox, GradientTile, Sheet, MockBanner.
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePresence } from "./motion";
import { Tag, cx } from "./primitives";

// ---------- Slider ----------
export function Slider({
  label,
  hint,
  value,
  display,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  /** One plain line under the label: what the number means (feedback F-054). */
  hint?: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3 h-full">
      <div className="flex items-start justify-between gap-3">
        <label htmlFor={id} className="text-white text-[15px] pt-0.5">
          {label}
        </label>
        <Tag variant="dark">Assumption</Tag>
      </div>
      {/* The hint takes the spare height, so every slider's value and track line up across the row. */}
      {hint && <p className="text-[14px] leading-snug text-dark-muted -mt-1 flex-1">{hint}</p>}
      <output htmlFor={id} className="t-mono !text-[22px] text-accent">
        {display}
      </output>
      <input
        id={id}
        className="range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

// ---------- TocBox ----------
export function TocBox({ items }: { items: { id: string; label: string }[] }) {
  return (
    <nav aria-label="Table of contents" className="bg-surface border border-line p-6">
      <p className="t-eyebrow text-muted mb-4">Table of contents</p>
      <ol className="list-none m-0 p-0 flex flex-col text-[15px]">
        {items.map((it, i) => (
          <li key={it.id} className="flex items-baseline gap-3">
            <span className="t-mono text-muted w-6">{String(i + 1).padStart(2, "0")}</span>
            {/* Taller links for a finger, same look (final check, D-55). */}
            <a href={`#${it.id}`} className="block py-1.5 text-ink-2 hover:text-accent-strong underline-offset-4 hover:underline">
              {it.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

// ---------- GradientTile ----------
const palettes = [
  ["#8FA8F5", "#2DD4BF", "#E9D5B5"],
  ["#2DD4BF", "#8FA8F5", "#F5E6C8"],
  ["#E9D5B5", "#8FA8F5", "#5EEAD4"],
  ["#A5B4FC", "#E7D7BD", "#0EA5A4"],
];
export function GradientTile({ label, variant = 0, className }: { label?: string; variant?: number; className?: string }) {
  const [a, b, c] = palettes[variant % palettes.length];
  return (
    <div
      className={cx("relative overflow-hidden grain", className)}
      style={{
        background: `radial-gradient(60% 80% at 20% 30%, ${a} 0%, transparent 70%), radial-gradient(55% 70% at 80% 70%, ${b} 0%, transparent 70%), radial-gradient(70% 60% at 60% 10%, ${c} 0%, transparent 70%), #dfe6f5`,
      }}
      aria-hidden={label ? undefined : true}
    >
      {label && <span className="absolute left-4 bottom-3 t-eyebrow !text-[12px] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">{label}</span>}
    </div>
  );
}

// ---------- Sheet (side panel on desktop, bottom sheet on mobile) ----------
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const id = useId();

  const sheet = usePresence(open);
  useEffect(() => {
    if (!open) return;
    returnTo.current = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      returnTo.current?.focus?.();
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open && sheet.mounted) panel.current?.focus();
  }, [open, sheet.mounted]);

  if (!sheet.mounted) return null;
  // Portalled to <body>: inside the page an ancestor's transform made "fixed" relative to that ancestor,
  // so on phones the bottom sheet opened off-screen (final check, D-55).
  return createPortal(
    <div className="fixed inset-0 z-[70]">
      <div className="sheet-backdrop absolute inset-0 bg-black/40" data-shown={sheet.shown || undefined} onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        data-shown={sheet.shown || undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        tabIndex={-1}
        className="sheet-panel absolute bg-white outline-none overflow-auto inset-x-0 bottom-0 max-h-[85vh] border-t border-line lg:inset-y-0 lg:right-0 lg:left-auto lg:w-[520px] lg:max-h-none lg:border-t-0 lg:border-l"
      >
        <div className="sticky top-0 bg-white border-b border-line flex items-center justify-between px-6 h-16">
          <h3 id={id} className="text-ink text-[18px] font-medium truncate">
            {title}
          </h3>
          <button type="button" onClick={onClose} className="shrink-0 h-10 px-2 -mr-2 t-eyebrow !text-[12px] text-muted hover:text-ink">
            Close ✕
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

// ---------- MockBanner ----------
export function MockBanner() {
  return (
    <div role="status" className="bg-capacity text-white text-center text-[13px] py-2 px-4 t-eyebrow !tracking-[0.1em]">
      Mock data for layout review (M0) — no number on this page is real yet
    </div>
  );
}
