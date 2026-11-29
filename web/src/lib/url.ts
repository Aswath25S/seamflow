// URL is the only state store (SPEC 12): no localStorage, no cookies.
import { useCallback, useSyncExternalStore } from "react";
import { navigate, pageForId } from "./route";

export const URL_KEYS = [
  "industry",
  "product",
  "checker",
  "group",
  "q",
  "f_industry",
  "f_country",
  "f_type",
  "f_size",
  "uk",
  "preset",
  "e",
  "p",
  "s",
  "view", // Targets page: "targets" (who to call first) or "groups" (platform deals), feedback F-041
] as const;
export type UrlKey = (typeof URL_KEYS)[number];
export type UrlState = Partial<Record<UrlKey, string>>;
export type UrlPatch = Partial<Record<UrlKey, string | null | undefined>>;

const EVENT = "urlstatechange";

export function parse(search: string): UrlState {
  const params = new URLSearchParams(search);
  const out: UrlState = {};
  for (const k of URL_KEYS) {
    const v = params.get(k);
    if (v != null && v !== "") out[k] = v;
  }
  return out;
}

/** Merge a patch into a query string; null/undefined/"" removes a key. Unknown keys are kept. */
export function merge(search: string, patch: UrlPatch): string {
  const params = new URLSearchParams(search);
  for (const [k, v] of Object.entries(patch)) {
    if (v == null || v === "") params.delete(k);
    else params.set(k, v);
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

let cachedSearch = "";
let cachedState: UrlState = {};
function snapshot(): UrlState {
  const s = window.location.search;
  if (s !== cachedSearch) {
    cachedSearch = s;
    cachedState = parse(s);
  }
  return cachedState;
}

function subscribe(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  window.addEventListener("popstate", cb);
  window.addEventListener("routechange", cb); // a page link can carry new query params
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("popstate", cb);
    window.removeEventListener("routechange", cb);
  };
}

export function setUrl(patch: UrlPatch): void {
  const next = merge(window.location.search, patch);
  history.replaceState(history.state, "", `${window.location.pathname}${next}${window.location.hash}`);
  window.dispatchEvent(new Event(EVENT));
}

export function useUrlState(): [UrlState, (patch: UrlPatch) => void] {
  const state = useSyncExternalStore(subscribe, snapshot, () => ({}));
  const set = useCallback((patch: UrlPatch) => setUrl(patch), []);
  return [state, set];
}

export function scrollToId(id: string): void {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  // The section is on another page (D-42): go there, keeping the URL state; the App scrolls to it.
  const page = pageForId(id);
  if (page) navigate(`${page}${window.location.search}#${id}`);
}
