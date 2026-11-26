// Four columns divided by vertical rules, each a UI card + numbered title, joined by SVG
// connectors with accent dashes that draw in once (ref 05). Stacks vertically on mobile.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "./primitives";

export interface Panel {
  card: ReactNode;
  title: string;
  body: string;
}

export function ConnectedPanels({ panels }: { panels: Panel[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return setDrawn(true);
    const io = new IntersectionObserver((e) => {
      if (e.some((x) => x.isIntersecting)) {
        setDrawn(true);
        io.disconnect();
      }
    }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="relative">
      <ol className="grid grid-cols-1 lg:grid-cols-4 border border-dark-line list-none m-0 p-0">
        {panels.map((p, i) => (
          <li
            key={i}
            className={cx(
              "relative flex flex-col p-5 lg:p-6",
              i > 0 && "border-t lg:border-t-0 lg:border-l border-dark-line",
            )}
          >
            {/* mobile connector: a short vertical line between stacked panels */}
            {i > 0 && (
              <svg className={cx("connector lg:hidden absolute -top-6 left-8 h-12 w-2 overflow-visible", drawn && "is-drawn")} aria-hidden="true">
                <path d="M1 0 V48" stroke="var(--dark-line)" strokeWidth="1" fill="none" />
                <path d="M1 18 V30" stroke="var(--accent)" strokeWidth="2" fill="none" />
              </svg>
            )}
            <div className="relative z-10 min-h-[240px] lg:min-h-[300px]">{p.card}</div>
            <div className="mt-6">
              <h3 className="text-white text-[20px] lg:text-[22px] font-medium tracking-[-0.01em] flex gap-3">
                <span className="t-mono text-dark-muted !text-[14px] pt-1">{String(i + 1).padStart(2, "0")}</span>
                {p.title}
              </h3>
              <p className="text-[15px] leading-snug text-dark-muted mt-2">{p.body}</p>
            </div>
          </li>
        ))}
      </ol>
      {/* desktop connectors: curves from each card's right edge to the next card's left edge */}
      <svg
        className={cx("connector hidden lg:block pointer-events-none absolute inset-0 w-full h-full z-20", drawn && "is-drawn")}
        viewBox="0 0 400 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {[0, 1, 2].map((i) => {
          const x0 = 100 * (i + 1) - 8;
          const x1 = 100 * (i + 1) + 8;
          const y0 = 30 + (i % 2) * 14;
          const y1 = 44 - (i % 2) * 14;
          return (
            <g key={i}>
              <path d={`M${x0} ${y0} C ${x0 + 6} ${y0}, ${x1 - 6} ${y1}, ${x1} ${y1}`} stroke="#3a3a3a" strokeWidth="1" fill="none" vectorEffect="non-scaling-stroke" />
              <path d={`M${x0 + 5} ${y0 + (y1 - y0) * 0.2} C ${x0 + 7} ${y0 + (y1 - y0) * 0.35}, ${x1 - 7} ${y1 - (y1 - y0) * 0.35}, ${x1 - 5} ${y1 - (y1 - y0) * 0.2}`} stroke="var(--accent)" strokeWidth="2" fill="none" vectorEffect="non-scaling-stroke" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
