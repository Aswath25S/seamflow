// The one dropdown for filters (feedback F-030, F-038): a closed cell with a label, the value and an arrow,
// and a list drawn in the site's own style (a native <select> list is drawn by the operating system and
// can't match). Select-only combobox pattern: arrows, Home/End, Enter, Escape, type to jump.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { usePresence } from "./motion";
import { cx } from "./primitives";

export function FilterRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("grid grid-cols-2 lg:grid-cols-4 gap-px bg-line border border-line", className)}>{children}</div>;
}

export type FilterOption = { value: string; label: string; count?: number; dot?: string };

export function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel = "All",
  allCount,
}: {
  label: string;
  value: string;
  onChange: (v: string | null) => void;
  options: FilterOption[];
  allLabel?: string;
  allCount?: number;
}) {
  const all: FilterOption[] = [{ value: "", label: allLabel, count: allCount }, ...options];
  const selectedIndex = Math.max(0, all.findIndex((o) => o.value === value));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selectedIndex);
  const pop = usePresence(open, 180);
  const wrap = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const optionId = (i: number) => `${id}-opt-${i}`;

  useEffect(() => {
    if (!open) return;
    setActive(selectedIndex);
    const onDoc = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDoc);
    return () => document.removeEventListener("pointerdown", onDoc);
  }, [open, selectedIndex]);

  // Keep the highlighted option in view while moving with the keyboard.
  useEffect(() => {
    if (open) document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" });
  }, [active, open]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (i: number) => {
    onChange(all[i].value || null);
    setOpen(false);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const last = all.length - 1;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === "ArrowDown") (e.preventDefault(), setActive((a) => Math.min(last, a + 1)));
    else if (e.key === "ArrowUp") (e.preventDefault(), setActive((a) => Math.max(0, a - 1)));
    else if (e.key === "Home") (e.preventDefault(), setActive(0));
    else if (e.key === "End") (e.preventDefault(), setActive(last));
    else if (e.key === "Enter" || e.key === " ") (e.preventDefault(), choose(active));
    else if (e.key === "Escape" || e.key === "Tab") setOpen(false);
    else if (e.key.length === 1) {
      const i = all.findIndex((o, k) => k > 0 && o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) setActive(i);
    }
  };

  const current = all[selectedIndex];
  return (
    <div ref={wrap} className={cx("relative bg-white ease transition-colors", open ? "bg-surface" : "hover:bg-surface")}>
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? optionId(active) : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onKey}
        className="w-full text-left flex flex-col cursor-pointer"
      >
        <span className="t-eyebrow !text-[11px] text-muted px-4 pt-3">{label}</span>
        <span className="h-11 pl-4 pr-10 flex items-center gap-2 text-ink text-[15px] min-w-0">
          {current.dot && <span aria-hidden="true" className="w-2 h-2 shrink-0" style={{ background: current.dot }} />}
          <span className="truncate">{current.label}</span>
          {current.count != null && <span className="t-mono !text-[12px] text-muted shrink-0">{current.count}</span>}
        </span>
      </button>
      <span aria-hidden="true" className={cx("pointer-events-none absolute right-4 bottom-3.5 text-muted text-[12px] ease transition-transform", open && "rotate-180")}>
        ▾
      </span>
      {pop.mounted && (
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          data-shown={pop.shown || undefined}
          className="pop absolute z-30 left-[-1px] right-[-1px] top-full mt-px max-h-[360px] overflow-auto list-none m-0 p-0 py-1 bg-white border border-line shadow-[0_8px_30px_rgba(0,0,0,0.08)]"
        >
          {all.map((o, i) => {
            const selected = i === selectedIndex;
            return (
              <li
                key={o.value || "__all"}
                id={optionId(i)}
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()} // keep focus on the button
                onClick={() => choose(i)}
                className={cx("flex items-center gap-2 px-4 py-2.5 text-[15px] cursor-pointer", i === active ? "bg-surface" : "bg-white", selected ? "text-ink font-medium" : "text-ink-2")}
              >
                <span aria-hidden="true" className="w-2 h-2 shrink-0" style={{ background: o.dot ?? "transparent" }} />
                <span className="flex-1 min-w-0">{o.label}</span>
                {o.count != null && <span className="t-mono !text-[12px] text-muted shrink-0">{o.count}</span>}
                <span aria-hidden="true" className={cx("w-4 shrink-0 text-accent-strong text-right", !selected && "invisible")}>
                  ✓
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
