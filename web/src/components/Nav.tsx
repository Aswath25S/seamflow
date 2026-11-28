// Floating black nav bar (feedback F-002, F-007, F-008; DECISIONS D-43): wordmark, one short link per page with
// the current one filled, and Download CSV. Below 1024 px: a Menu button and a full-screen sheet.
import { useEffect, useRef, useState } from "react";
import { PAGES } from "../lib/route";
import { usePresence } from "./motion";
import { cx } from "./primitives";

const LINKS = PAGES.map((p) => ({ href: p.path, label: p.label }));

const csvHref = `${import.meta.env.BASE_URL}data/tic_market_map.csv`;

export function Nav({ path }: { path: string }) {
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  const menu = usePresence(open, 280);
  useEffect(() => {
    if (open && menu.mounted) sheet.current?.querySelector<HTMLElement>("a,button")?.focus();
  }, [open, menu.mounted]);
  useEffect(() => {
    if (!open) return;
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
    <header className="site-nav sticky top-0 z-40 pt-3">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 bg-white px-3 py-2">
        Skip to the content
      </a>
      <div className="container-x">
        {/* Floating black bar (F-007): stands apart from the white page below it, as in the builder's
            hyphenate (floating card) and sunday (black bar) projects. */}
        <div className="flex items-center justify-between gap-6 h-14 lg:h-16 bg-black text-white pl-5 pr-2 lg:pr-3 border border-black shadow-[0_10px_30px_rgba(0,0,0,0.18)]">
          <a href="/" className="flex items-center gap-3 font-semibold tracking-[0.16em] text-[13px] lg:text-[14px] whitespace-nowrap text-white">
            <span aria-hidden="true" className="w-2.5 h-2.5 bg-accent" />
            TIC MARKET MAP
          </a>
          <nav aria-label="Pages" className="hidden lg:block">
            <ul className="flex items-center gap-1 list-none m-0 p-0">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    aria-current={l.href === path ? "page" : undefined}
                    className={cx(
                      "inline-flex items-center h-9 px-3 text-[14px] font-medium ease transition-colors",
                      l.href === path ? "bg-accent text-black" : "text-[#c9ccd3] hover:text-white hover:bg-white/10",
                    )}
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <a href={csvHref} download className="hidden lg:inline-flex items-center h-10 px-4 t-eyebrow !text-[12px] border border-white/30 text-white hover:bg-white hover:text-black ease transition-colors">
            Download CSV
          </a>
          <button
            ref={menuBtn}
            type="button"
            className="lg:hidden t-eyebrow !text-[12px] h-10 px-4 border border-white/40 text-white"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen(true)}
          >
            Menu
          </button>
        </div>
      </div>
      {menu.mounted && (
        <div ref={sheet} id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu" data-shown={menu.shown || undefined} className="menu-sheet fixed inset-0 z-50 bg-white flex flex-col">
          <div className="container-x flex items-center justify-between h-16 border-b border-line">
            <span className="text-ink font-semibold tracking-[0.16em] text-[14px]">TIC MARKET MAP</span>
            <button type="button" className="t-eyebrow !text-[12px] h-10 px-4 border border-black text-ink" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
          <ul className="list-none m-0 p-0 divide-y divide-line border-b border-line">
            {LINKS.map((l, i) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  aria-current={l.href === path ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={cx("container-x flex items-center justify-between h-16 text-[22px] border-l-[3px]", l.href === path ? "text-accent-strong border-accent-strong bg-accent-soft" : "text-ink border-transparent")}
                >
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
          <div className="container-x flex mt-auto mb-8 pt-8">
            <a href={csvHref} download className="flex-1 inline-flex items-center justify-center h-[52px] t-eyebrow !text-[12px] bg-black text-white border border-black">
              Download CSV
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
