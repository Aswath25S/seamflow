// Builder feedback mode (DECISIONS D-41). Loaded only by the Vite dev server (`import.meta.env.DEV`
// in main.tsx), so it is not in the production build. Notes are POSTed to the dev server, which
// writes them to <repo>/feedback/. Inline styles on purpose: no Tailwind classes leak into the site CSS.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";

const KINDS = ["Bug", "Wrong data", "Copy", "Design", "Idea", "Question"] as const;
type Kind = (typeof KINDS)[number];

type Target = {
  section: string;
  heading: string;
  selector: string;
  text: string;
  rect: { x: number; y: number; w: number; h: number };
};
type Note = {
  id: string;
  created: string;
  status: string;
  kind: string;
  note: string;
  target: Target | null;
  page: { url: string };
  reply: string;
};
type Mode = "idle" | "picking" | "writing" | "list";

const Z = 2147483000;
const ROOT_ATTR = "data-feedback-root";

// ---------- what was clicked ----------
function selectorFor(el: Element): string {
  const parts: string[] = [];
  let e: Element | null = el;
  while (e && e !== document.body && parts.length < 6) {
    if (e.id) {
      parts.unshift(`#${CSS.escape(e.id)}`);
      break;
    }
    const tag = e.tagName.toLowerCase();
    const parent: Element | null = e.parentElement;
    if (!parent) break;
    const same = [...parent.children].filter((c) => c.tagName === e!.tagName);
    parts.unshift(same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(e) + 1})` : tag);
    e = parent;
  }
  return parts.join(" > ");
}

function describe(el: Element): Target {
  const section = el.closest("section");
  const scope = section ?? document.body;
  const headings = [...scope.querySelectorAll("h1,h2,h3,h4")].filter(
    (h) => h === el || h.contains(el) || h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  const heading = headings.length ? (headings[headings.length - 1] as HTMLElement).innerText.trim() : "";
  const labelled = el.closest("[aria-label]")?.getAttribute("aria-label") ?? "";
  const text =
    el.tagName === "CANVAS"
      ? `chart${labelled ? `: ${labelled}` : ""}`
      : ((el as HTMLElement).innerText || el.getAttribute("aria-label") || labelled || el.tagName).trim();
  const r = el.getBoundingClientRect();
  return {
    section: section ? `${section.getAttribute("aria-label") ?? ""} (#${section.id})`.trim() : "",
    heading: heading.replace(/\s+/g, " ").slice(0, 160),
    selector: selectorFor(el),
    text: text.replace(/\s+/g, " ").slice(0, 300),
    rect: { x: Math.round(r.left), y: Math.round(r.top + window.scrollY), w: Math.round(r.width), h: Math.round(r.height) },
  };
}

function pageInfo() {
  const dark =
    document.documentElement.dataset.theme === "dark" ||
    (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  return {
    url: location.pathname + location.search + location.hash,
    viewport: `${innerWidth}×${innerHeight} @${devicePixelRatio}x`,
    theme: dark ? "dark" : "light",
    scrollY: Math.round(scrollY),
  };
}

// ---------- styles ----------
const font: CSSProperties = { fontFamily: "var(--font-sans), system-ui, sans-serif", fontSize: 14, lineHeight: 1.4 };
const panel: CSSProperties = {
  ...font,
  position: "fixed",
  right: 16,
  bottom: 64,
  width: "min(420px, calc(100vw - 32px))",
  maxHeight: "min(70vh, 640px)",
  overflow: "auto",
  background: "var(--surface, #fff)",
  color: "var(--ink, #111)",
  border: "1px solid var(--line, #ccc)",
  boxShadow: "0 8px 30px rgba(0,0,0,.18)",
  padding: 16,
  zIndex: Z,
};
const btn = (primary = false): CSSProperties => ({
  ...font,
  minHeight: 36,
  padding: "6px 12px",
  border: `1px solid ${primary ? "var(--accent-strong, #234)" : "var(--line, #ccc)"}`,
  background: primary ? "var(--accent-strong, #234)" : "var(--bg, #fff)",
  color: primary ? "#fff" : "var(--ink, #111)",
  cursor: "pointer",
});

// ---------- component ----------
function FeedbackTool() {
  const [mode, setMode] = useState<Mode>("idle");
  const [hover, setHover] = useState<DOMRect | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [kind, setKind] = useState<Kind>("Design");
  const [text, setText] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/__feedback");
      if (r.ok) setNotes(await r.json());
    } catch {
      /* dev server not reachable: the count just stays as it was */
    }
  }, []);
  useEffect(() => void refresh(), [refresh]);

  // Picking: highlight what's under the pointer; the next click chooses it and is not passed to the page.
  useEffect(() => {
    if (mode !== "picking") return;
    const inTool = (e: Event) => (e.target as Element | null)?.closest?.(`[${ROOT_ATTR}]`);
    const move = (e: PointerEvent) => {
      if (inTool(e)) return setHover(null);
      setHover((e.target as Element).getBoundingClientRect());
    };
    const pick = (e: MouseEvent) => {
      if (inTool(e)) return;
      e.preventDefault();
      e.stopPropagation();
      setTarget(describe(e.target as Element));
      setHover(null);
      setMode("writing");
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && (setHover(null), setMode("idle"));
    document.addEventListener("pointermove", move, true);
    document.addEventListener("click", pick, true);
    document.addEventListener("keydown", key, true);
    document.body.style.cursor = "crosshair";
    return () => {
      document.removeEventListener("pointermove", move, true);
      document.removeEventListener("click", pick, true);
      document.removeEventListener("keydown", key, true);
      document.body.style.cursor = "";
    };
  }, [mode]);

  useEffect(() => {
    if (mode === "writing") area.current?.focus();
    if (mode === "list") void refresh();
  }, [mode, refresh]);

  const save = async () => {
    if (!text.trim()) return;
    setError("");
    try {
      const r = await fetch("/__feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // whole-page notes have no kind: Claude sorts them (feedback:kind)
        body: JSON.stringify({ kind: target ? kind : null, note: text, target, page: pageInfo() }),
      });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error ?? r.statusText);
      setToast(`Saved ${body.id}`);
      setTimeout(() => setToast(""), 2500);
      setText("");
      setTarget(null);
      setMode("idle");
      void refresh();
    } catch (e) {
      setError(`Not saved: ${(e as Error).message}. Is the dev server running?`);
    }
  };

  const open = notes.filter((n) => n.status !== "done").length;

  return (
    <div {...{ [ROOT_ATTR]: "" }}>
      {hover && mode === "picking" && (
        <div
          aria-hidden
          style={{
            position: "fixed",
            left: hover.left - 2,
            top: hover.top - 2,
            width: hover.width + 4,
            height: hover.height + 4,
            outline: "2px solid var(--accent, #2a6)",
            background: "color-mix(in srgb, var(--accent, #2a6) 12%, transparent)",
            pointerEvents: "none",
            zIndex: Z - 1,
          }}
        />
      )}

      <div style={{ position: "fixed", right: 16, bottom: 16, display: "flex", gap: 8, zIndex: Z }}>
        {toast && (
          <span role="status" style={{ ...font, alignSelf: "center", padding: "6px 10px", background: "var(--ink, #111)", color: "var(--bg, #fff)" }}>
            {toast}
          </span>
        )}
        <button type="button" style={btn()} onClick={() => setMode(mode === "list" ? "idle" : "list")}>
          Notes{notes.length ? ` (${open} open)` : ""}
        </button>
        <button
          type="button"
          style={btn(true)}
          aria-pressed={mode === "picking"}
          onClick={() => setMode(mode === "picking" ? "idle" : "picking")}
        >
          {mode === "picking" ? "Click a part of the page… (Esc)" : "Feedback"}
        </button>
      </div>

      {mode === "writing" && (
        <div role="dialog" aria-label="Write feedback" style={panel}>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>{target ? "Feedback on this part" : "Feedback on the page"}</div>
          {target && (
            <div style={{ fontSize: 12, color: "var(--muted, #666)", marginBottom: 10 }}>
              {target.section}
              {target.heading && ` › ${target.heading}`}
              <div style={{ marginTop: 4, color: "var(--ink-2, #333)" }}>“{target.text.slice(0, 140)}”</div>
            </div>
          )}
          {target ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
              {KINDS.map((k) => (
                <button key={k} type="button" aria-pressed={kind === k} style={{ ...btn(kind === k), minHeight: 30, padding: "4px 10px" }} onClick={() => setKind(k)}>
                  {k}
                </button>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: 12, color: "var(--muted, #666)", marginBottom: 10 }}>
              Write it as it comes; Claude sorts it into the right category.
            </div>
          )}
          <textarea
            ref={area}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void save();
              if (e.key === "Escape") setMode("idle");
            }}
            rows={5}
            placeholder="What's wrong, or what should change?"
            aria-label="Feedback"
            style={{ ...font, width: "100%", boxSizing: "border-box", padding: 8, border: "1px solid var(--line, #ccc)", background: "var(--bg, #fff)", color: "var(--ink, #111)" }}
          />
          {error && <div style={{ color: "#b00020", fontSize: 13, marginTop: 6 }}>{error}</div>}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10, gap: 8 }}>
            <button type="button" style={btn()} onClick={() => { setTarget(null); setMode("idle"); }}>
              Cancel
            </button>
            <span style={{ fontSize: 12, color: "var(--muted, #666)" }}>⌘/Ctrl + Enter</span>
            <button type="button" style={btn(true)} onClick={() => void save()} disabled={!text.trim()}>
              Save note
            </button>
          </div>
        </div>
      )}

      {mode === "list" && (
        <div role="dialog" aria-label="Feedback notes" style={panel}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <strong>Notes · {open} open · {notes.length - open} done</strong>
            <button type="button" style={btn()} onClick={() => { setTarget(null); setMode("writing"); }}>
              Note on whole page
            </button>
          </div>
          {!notes.length && <div style={{ color: "var(--muted, #666)" }}>No notes yet. Press Feedback, then click any part of the page.</div>}
          {[...notes].reverse().map((n) => (
            <div key={n.id} style={{ borderTop: "1px solid var(--line, #ccc)", padding: "10px 0", opacity: n.status === "done" ? 0.65 : 1 }}>
              <div style={{ fontSize: 12, color: "var(--muted, #666)" }}>
                {n.id} · {n.kind} · {n.status}
                {n.target?.section && ` · ${n.target.section}`}
              </div>
              <div style={{ whiteSpace: "pre-wrap", margin: "4px 0" }}>{n.note}</div>
              {n.reply && (
                <div style={{ fontSize: 13, borderLeft: "3px solid var(--accent, #2a6)", paddingLeft: 8, color: "var(--ink-2, #333)" }}>
                  {n.reply}
                </div>
              )}
              {n.page?.url && (
                <a href={n.page.url} style={{ fontSize: 12 }} onClick={() => setMode("idle")}>
                  Open where it was written
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function mountFeedback() {
  if (navigator.webdriver) return; // keep automated tests and screenshots clean
  const host = document.createElement("div");
  host.setAttribute(ROOT_ATTR, "");
  document.body.appendChild(host);
  createRoot(host).render(<FeedbackTool />);
}
