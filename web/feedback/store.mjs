// Builder feedback store (DECISIONS D-41). Dev-only: used by the Vite dev server plugin and by
// `npm run feedback:md`. Notes live in <repo>/feedback/ (git-ignored) and never ship with the site.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "feedback");
const JSON_FILE = join(DIR, "notes.json");
const MD_FILE = join(DIR, "FEEDBACK.md");

export const KINDS = ["Bug", "Wrong data", "Copy", "Design", "Idea", "Question"];
export const UNSORTED = "Unsorted";

export function load() {
  if (!existsSync(JSON_FILE)) return [];
  return JSON.parse(readFileSync(JSON_FILE, "utf8"));
}

function save(notes) {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(JSON_FILE, JSON.stringify(notes, null, 2) + "\n");
  writeFileSync(MD_FILE, render(notes));
}

const clip = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + "…" : s || "");

/** Validate and store one note from the browser. Returns the stored note. */
export function add(input) {
  const note = String(input.note ?? "").trim();
  if (!note) throw new Error("empty note");
  const notes = load();
  const n = notes.reduce((m, x) => Math.max(m, Number(String(x.id).slice(2)) || 0), 0) + 1;
  const t = input.target ?? null;
  const stored = {
    id: `F-${String(n).padStart(3, "0")}`,
    created: new Date().toISOString(),
    status: "open",
    // Whole-page notes come without a kind; Claude sorts them (`kind` command below).
    kind: KINDS.includes(input.kind) ? input.kind : UNSORTED,
    note: clip(note, 4000),
    page: {
      url: clip(String(input.page?.url ?? ""), 500),
      viewport: clip(String(input.page?.viewport ?? ""), 40),
      theme: clip(String(input.page?.theme ?? ""), 20),
      scrollY: Number(input.page?.scrollY) || 0,
    },
    target: t && {
      section: clip(String(t.section ?? ""), 80),
      heading: clip(String(t.heading ?? ""), 160),
      selector: clip(String(t.selector ?? ""), 400),
      text: clip(String(t.text ?? ""), 300),
      rect: t.rect ?? null,
    },
    reply: "",
  };
  notes.push(stored);
  save(notes);
  return stored;
}

/** Rewrite FEEDBACK.md from notes.json (run after editing statuses or replies by hand). */
export function rerender() {
  save(load());
}

export function render(notes) {
  const open = notes.filter((x) => x.status !== "done");
  const done = notes.filter((x) => x.status === "done");
  const one = (x) => {
    const where = x.target
      ? `${x.target.section || "page"}${x.target.heading ? ` › "${x.target.heading}"` : ""}`
      : "whole page";
    return [
      `## ${x.id} · ${x.kind} · ${x.status}`,
      "",
      ...x.note.split("\n").map((l) => `> ${l}`),
      "",
      `- **Where:** ${where}`,
      ...(x.target?.text ? [`- **Element text:** "${x.target.text.replace(/\s+/g, " ")}"`] : []),
      ...(x.target?.selector ? [`- **Selector:** \`${x.target.selector}\``] : []),
      `- **Page:** \`${x.page.url}\` · ${x.page.viewport} · ${x.page.theme}`,
      `- **Written:** ${x.created.slice(0, 16).replace("T", " ")} UTC`,
      ...(x.reply ? [`- **Reply:** ${x.reply}`] : []),
      "",
    ].join("\n");
  };
  return [
    "# Feedback inbox",
    "",
    `${open.length} open · ${done.length} done. Written by the dev server from notes.json; edit that file, not this one.`,
    "",
    ...(open.length ? ["# Open", "", ...open.map(one)] : []),
    ...(done.length ? ["# Done", "", ...done.map(one)] : []),
  ].join("\n");
}

/** Close a note with a short reply saying what changed. */
export function resolve(id, reply) {
  const notes = load();
  const n = notes.find((x) => x.id === id);
  if (!n) throw new Error(`no note ${id}`);
  if (!String(reply ?? "").trim()) throw new Error("a reply saying what changed is required");
  n.status = "done";
  n.reply = String(reply).trim();
  n.resolved = new Date().toISOString();
  save(notes);
  return n;
}

/** Give a note its category (whole-page notes arrive Unsorted). */
export function setKind(id, kind) {
  if (!KINDS.includes(kind)) throw new Error(`kind must be one of: ${KINDS.join(", ")}`);
  const notes = load();
  const n = notes.find((x) => x.id === id);
  if (!n) throw new Error(`no note ${id}`);
  n.kind = kind;
  save(notes);
  return n;
}

// CLI:
//   node web/feedback/store.mjs                 re-render FEEDBACK.md
//   node web/feedback/store.mjs open            list open notes; exit 1 if there are any
//   node web/feedback/store.mjs kind F-001 Copy set a note's category
//   node web/feedback/store.mjs done F-001 "…"  close a note with a reply
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, id, ...rest] = process.argv.slice(2);
  if (cmd === "kind") {
    const n = setKind(id, rest.join(" "));
    console.log(`${n.id} is ${n.kind}.`);
  } else if (cmd === "open") {
    const open = load().filter((x) => x.status !== "done");
    for (const x of open) console.log(`${x.id} · ${x.kind} · ${x.target?.section || "page"} · ${x.note.split("\n")[0].slice(0, 100)}`);
    console.log(`${open.length} open note(s).`);
    process.exit(open.length ? 1 : 0);
  } else if (cmd === "done") {
    const n = resolve(id, rest.join(" "));
    console.log(`${n.id} done.`);
  } else {
    rerender();
    console.log(`Rendered ${MD_FILE} (${load().length} notes).`);
  }
}
