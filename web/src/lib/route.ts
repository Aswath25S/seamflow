// Pages (DECISIONS D-42). The site is split into five pages, chosen with the builder (feedback F-001).
// Still fully static: Vercel rewrites these paths to index.html, and the dev/preview servers do the same.
// Each section keeps its id, so `#targets` from anywhere opens /where-to-sell#targets.
import { useSyncExternalStore } from "react";

export type PageDef = { path: string; label: string; blurb: string; sections: string[] };

export const PAGES: PageDef[] = [
  { path: "/", label: "Overview", blurb: "What this is, the four findings and the key numbers", sections: ["top", "numbers", "how", "industries"] },
  { path: "/explore", label: "Explore", blurb: "Every industry, product type and checker", sections: ["explore"] },
  { path: "/where-to-sell", label: "Where to sell", blurb: "Where the pain is, the biggest platform deals and who to call first", sections: ["pain", "groups", "targets"] },
  { path: "/market", label: "Market", blurb: "Market size by industry, with assumptions you can change, and charts", sections: ["market", "charts"] },
  { path: "/method", label: "Method", blurb: "Sources, method, limits, open questions and about", sections: ["method", "questions", "about"] },
];

export const SITE_TITLE = "TIC Market Map";

/** The page a section (or Method subsection, `m-…`) lives on; null if unknown. */
export function pageForId(id: string): string | null {
  if (id.startsWith("m-")) return "/method";
  return PAGES.find((p) => p.sections.includes(id))?.path ?? null;
}

export function normalisePath(pathname: string): string {
  const p = pathname.replace(/\/+$/, "") || "/";
  return PAGES.some((x) => x.path === p) ? p : "/";
}

export function pageFor(path: string): PageDef {
  return PAGES.find((p) => p.path === path) ?? PAGES[0];
}

export function nextPage(path: string): PageDef | null {
  const i = PAGES.findIndex((p) => p.path === path);
  return i >= 0 && i < PAGES.length - 1 ? PAGES[i + 1] : null;
}

const EVENT = "routechange";

function subscribe(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  window.addEventListener("popstate", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("popstate", cb);
  };
}

export function usePath(): string {
  return useSyncExternalStore(subscribe, () => normalisePath(window.location.pathname), () => "/");
}

/** Go to an internal URL ("/explore?industry=x#explore"). The App scrolls to the hash, or to the top. */
export function navigate(to: string, { replace = false }: { replace?: boolean } = {}): void {
  const url = new URL(to, window.location.href);
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (next === `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.dispatchEvent(new Event(EVENT));
    return;
  }
  if (replace) history.replaceState(null, "", next);
  else history.pushState(null, "", next);
  window.dispatchEvent(new Event(EVENT));
}

/**
 * Where an in-page link should go, or null to let the browser handle it.
 * "#targets" → "/where-to-sell?…#targets" when that section is on another page;
 * "?industry=x#explore" and "/explore?…" → that page.
 */
export function resolveHref(href: string, loc: { pathname: string; search: string } = window.location): string | null {
  if (!href || /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("//")) return null; // external, mailto:, …
  const here = normalisePath(loc.pathname);
  if (href.startsWith("#")) {
    const page = pageForId(href.slice(1));
    return page && page !== here ? `${page}${loc.search}${href}` : null;
  }
  if (href.startsWith("?")) {
    const hash = href.includes("#") ? href.slice(href.indexOf("#")) : "";
    const page = (hash && pageForId(hash.slice(1))) || here;
    return `${page}${href}`;
  }
  if (href.startsWith("/")) {
    const path = href.split(/[?#]/)[0];
    if (path.startsWith("/data/") || path.includes(".")) return null; // files: CSV, JSON, images
    return href;
  }
  return null;
}

/** Send plain clicks on internal links through the router (once, at start-up). */
export function installLinkHandler(): () => void {
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    const to = resolveHref(a.getAttribute("href") ?? "");
    if (!to) return;
    e.preventDefault();
    navigate(to);
  };
  document.addEventListener("click", onClick);
  return () => document.removeEventListener("click", onClick);
}

/** Scroll to an element by id, after the page that holds it has rendered (it may load late). */
export function scrollWhenReady(id: string, smooth = false, tries = 40): void {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
    return;
  }
  if (tries > 0) requestAnimationFrame(() => scrollWhenReady(id, smooth, tries - 1));
}
