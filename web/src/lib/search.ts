// Search over checkers and groups: prefix first, then substring, then fuzzy (bigram Dice).

export function normalize(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function bigrams(s: string): Map<string, number> {
  const m = new Map<string, number>();
  const t = s.replace(/ /g, "");
  for (let i = 0; i < t.length - 1; i++) {
    const g = t.slice(i, i + 2);
    m.set(g, (m.get(g) ?? 0) + 1);
  }
  return m;
}

export function dice(a: string, b: string): number {
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const A = bigrams(a);
  const B = bigrams(b);
  let inter = 0;
  let total = 0;
  for (const [g, n] of A) {
    inter += Math.min(n, B.get(g) ?? 0);
    total += n;
  }
  for (const n of B.values()) total += n;
  return (2 * inter) / total;
}

/** 0 = no match; higher = better. */
export function matchScore(query: string, text: string): number {
  const q = normalize(query);
  const t = normalize(text);
  if (!q) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 90;
  if (t.split(" ").some((w) => w.startsWith(q))) return 80;
  if (t.includes(q)) return 70;
  const best = Math.max(dice(q, t), ...t.split(" ").map((w) => dice(q, w)));
  return best >= 0.5 ? Math.round(best * 60) : 0;
}

export function search<T>(items: T[], query: string, fields: (item: T) => string[], limit = 8): T[] {
  if (!normalize(query)) return [];
  return items
    .map((item) => ({ item, score: Math.max(...fields(item).map((f) => matchScore(query, f))) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.item);
}
