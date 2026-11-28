// A small picture per hero finding, drawn from that finding's own numbers (builder feedback F-003):
// the four cards look different because they say different things. Decorative: the headline states
// the number, so the SVG is aria-hidden.
import type { CoreData } from "../lib/data";
import type { Finding } from "../types";

const W = 320;
const H = 140;

function params(link: string) {
  const q = link.includes("?") ? link.slice(link.indexOf("?") + 1).split("#")[0] : "";
  return new URLSearchParams(q);
}

/** Market estimate per industry; the finding's industry highlighted. */
function Bars({ core, highlight }: { core: CoreData; highlight: string }) {
  const rows = core.industries
    .filter((i) => i.marketEstimateEur)
    .map((i) => ({ id: i.id, v: i.marketEstimateEur!.mid }))
    .sort((a, b) => b.v - a.v);
  const max = Math.max(...rows.map((r) => r.v), 1);
  const n = rows.length;
  const gap = 10;
  const bw = Math.min(44, (W - 64 - gap * (n - 1)) / Math.max(n, 1));
  const x0 = (W - (bw * n + gap * (n - 1))) / 2;
  return (
    <>
      <line x1={24} x2={W - 24} y1={H - 28} y2={H - 28} stroke="var(--line)" />
      {rows.map((r, i) => {
        const h = Math.max(4, (r.v / max) * (H - 52));
        return <rect key={r.id} x={x0 + i * (bw + gap)} y={H - 28 - h} width={bw} height={h} fill={r.id === highlight ? "var(--accent-strong)" : "#cfd5e3"} />;
      })}
    </>
  );
}

/** 240 seats; the product type's approved checkers fill them from the bottom, like a queue or a crowd. */
function Seats({ n, color }: { n: number; color: string }) {
  const cols = 24;
  const rows = 10;
  const filled = Math.min(n, cols * rows);
  const dx = (W - 48) / (cols - 1);
  const dy = (H - 50) / (rows - 1); // leaves the bottom strip for the card number
  const out = [];
  for (let k = 0; k < cols * rows; k++) {
    const row = rows - 1 - Math.floor(k / cols); // bottom row first
    const col = k % cols;
    out.push(<circle key={k} cx={24 + col * dx} cy={14 + row * dy} r={k < filled ? 3.2 : 2} fill={k < filled ? color : "#d9dde6"} />);
  }
  return <>{out}</>;
}

/** One parent group (the hub) and each of its checkers. */
function Hub({ n }: { n: number }) {
  const cx = W / 2;
  const cy = H / 2 - 4;
  const rx = 104;
  const ry = 44;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  });
  return (
    <>
      {pts.map((p, i) => (
        <line key={`l${i}`} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke="#cfd5e3" />
      ))}
      {pts.map((p, i) => (
        <circle key={`c${i}`} cx={p.x} cy={p.y} r={5} fill="var(--ink)" />
      ))}
      <circle cx={cx} cy={cy} r={11} fill="var(--accent-strong)" />
    </>
  );
}

export function FindingFigure({ finding, core, label }: { finding: Finding; core: CoreData; label: string }) {
  const p = params(finding.deepLink);
  const product = p.get("product");
  const industry = p.get("industry");
  const group = p.get("group");
  let figure = null;
  if (product) {
    const pt = core.productTypes.find((x) => x.id === product);
    if (pt) figure = <Seats n={pt.nCheckers} color={pt.painType === "capacity" ? "var(--capacity)" : "var(--competition)"} />;
  } else if (group) {
    const m = finding.headline.match(/(\d+) checkers?/);
    if (m) figure = <Hub n={Math.min(Number(m[1]), 40)} />;
  } else if (industry) {
    figure = <Bars core={core} highlight={industry} />;
  }
  return (
    <div className="relative h-[140px] bg-surface border-b border-line overflow-hidden">
      {figure && (
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 w-full h-full" aria-hidden="true">
          {figure}
        </svg>
      )}
      <span className="absolute left-4 bottom-3 t-mono !text-[12px] text-muted">{label}</span>
    </div>
  );
}
