// Floating nav bar (feedback F-002, F-007, F-008, F-010; DECISIONS D-43, D-45): black over white sections, white over black ones: wordmark, one short link per page with
// the current one filled, and Download CSV. Below 1024 px: a Menu button and a full-screen sheet.
import { useEffect, useRef, useState } from "react";
import { PAGES } from "../lib/route";
import { usePresence } from "./motion";
import { cx } from "./primitives";

const LINKS = PAGES.map((p) => ({ href: p.path, label: p.label }));

const csvHref = `${import.meta.env.BASE_URL}data/tic_market_map.csv`;

/** True while the bar floats over a black section (feedback F-010): the bar then inverts to white. */
function useOverDark(bar: React.RefObject<HTMLElement | null>, path: string): boolean {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const el = bar.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const behind = document.elementsFromPoint(window.innerWidth / 2, r.top + r.height / 2).find((n) => !n.closest(".site-nav"));
      setDark(!!behind?.closest(".section-dark"));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    const timers = [setTimeout(check, 250), setTimeout(check, 1000)]; // after the page's content has rendered
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
  }, [bar, path]);
  return dark;
}

export function Nav({ path }: { path: string }) {
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const light = useOverDark(bar, path); // over a black section: white bar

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
        <div
          ref={bar}
          data-tone={light ? "light" : "dark"}
          className={cx(
            "flex items-center justify-between gap-6 h-14 lg:h-16 pl-5 pr-2 lg:pr-3 border transition-colors duration-300",
            light ? "bg-white text-black border-white shadow-[0_10px_30px_rgba(0,0,0,0.45)]" : "bg-black text-white border-black shadow-[0_10px_30px_rgba(0,0,0,0.18)]",
          )}
        >
          <a href="/" className={cx("flex items-center gap-3 min-h-6 font-semibold tracking-[0.16em] text-[13px] lg:text-[14px] whitespace-nowrap transition-colors duration-300", light ? "text-black" : "text-white")}>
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
                      l.href === path
                        ? light
                          ? "bg-black text-white"
                          : "bg-accent text-black"
                        : light
                          ? "text-ink-2 hover:text-black hover:bg-black/5"
                          : "text-[#c9ccd3] hover:text-white hover:bg-white/10",
                    )}
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <a
            href={csvHref}
            download
            className={cx(
              "hidden lg:inline-flex items-center h-10 px-4 t-eyebrow !text-[12px] border ease transition-colors",
              light ? "border-black/30 text-black hover:bg-black hover:text-white" : "border-white/30 text-white hover:bg-white hover:text-black",
            )}
          >
            Download CSV
          </a>
          <button
            ref={menuBtn}
            type="button"
            className={cx("lg:hidden t-eyebrow !text-[12px] h-10 px-4 border transition-colors duration-300", light ? "border-black/40 text-black" : "border-white/40 text-white")}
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
          <div className="container-x w-full flex items-center justify-between h-16 border-b border-line">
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
          <div className="container-x w-full flex mt-auto mb-8 pt-8">
            <a href={csvHref} download className="flex-1 inline-flex items-center justify-center h-[52px] t-eyebrow !text-[12px] bg-black text-white border border-black">
              Download CSV
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
