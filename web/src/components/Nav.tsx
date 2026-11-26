// Sticky white nav (ref 02): text wordmark, tracked links, joined DOWNLOAD CSV + ABOUT ME buttons.
import { useEffect, useRef, useState } from "react";
import { cx } from "./primitives";

const LINKS = [
  { href: "#explore", label: "Explore" },
  { href: "#pain", label: "Pain" },
  { href: "#groups", label: "Groups" },
  { href: "#targets", label: "Targets" },
  { href: "#market", label: "Market" },
  { href: "#method", label: "Method" },
];

const csvHref = `${import.meta.env.BASE_URL}data/tic_market_map.csv`;

export function Nav() {
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    sheet.current?.querySelector<HTMLElement>("a,button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      menuBtn.current?.focus();
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-line">
      <a href="#explore" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 bg-white px-3 py-2">
        Skip to the explorer
      </a>
      <div className="container-x flex items-center justify-between h-16 lg:h-[72px]">
        <a href="#top" className="text-ink font-semibold tracking-[0.16em] text-[14px] whitespace-nowrap">
          TIC MARKET MAP
        </a>
        <nav aria-label="Sections" className="hidden lg:block">
          <ul className="flex gap-8 list-none m-0 p-0">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="t-eyebrow !text-[13px] text-ink-2 hover:text-accent-strong ease transition-colors">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="hidden lg:flex [&>*+*]:-ml-px">
          <a href={csvHref} download className="inline-flex items-center h-11 px-5 t-eyebrow !text-[12px] border border-black text-ink hover:bg-surface">
            Download CSV
          </a>
          <a href="#about" className="relative inline-flex items-center h-11 pl-5 pr-7 t-eyebrow !text-[12px] bg-black text-white border border-black hover:bg-[#1f1f1f] after:absolute after:right-0 after:inset-y-0 after:w-1 after:bg-accent">
            About me
          </a>
        </div>
        <button
          ref={menuBtn}
          type="button"
          className="lg:hidden t-eyebrow !text-[12px] h-10 px-4 border border-black text-ink"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen(true)}
        >
          Menu
        </button>
      </div>
      {open && (
        <div ref={sheet} id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-50 bg-white flex flex-col">
          <div className="container-x flex items-center justify-between h-16 border-b border-line">
            <span className="text-ink font-semibold tracking-[0.16em] text-[14px]">TIC MARKET MAP</span>
            <button type="button" className="t-eyebrow !text-[12px] h-10 px-4 border border-black text-ink" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
          <ul className="list-none m-0 p-0 divide-y divide-line border-b border-line">
            {LINKS.map((l, i) => (
              <li key={l.href}>
                <a href={l.href} onClick={() => setOpen(false)} className="container-x flex items-center justify-between h-16 text-ink text-[22px]">
                  <span className="flex gap-4 items-baseline">
                    <span className="t-mono text-muted">{String(i + 1).padStart(2, "0")}</span>
                    {l.label}
                  </span>
                  <span aria-hidden="true" className="text-muted">
                    ↗
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <div className={cx("container-x flex mt-auto mb-8 pt-8 [&>*]:flex-1 [&>*+*]:-ml-px")}>
            <a href={csvHref} download className="inline-flex items-center justify-center h-[52px] t-eyebrow !text-[12px] border border-black text-ink">
              Download CSV
            </a>
            <a href="#about" onClick={() => setOpen(false)} className="relative inline-flex items-center justify-center h-[52px] t-eyebrow !text-[12px] bg-black text-white border border-black after:absolute after:right-0 after:inset-y-0 after:w-1 after:bg-accent">
              About me
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
