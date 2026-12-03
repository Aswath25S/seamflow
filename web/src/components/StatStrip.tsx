// Black stat strip (ref 04): index, huge number + unit, title, body with <em> key phrase in white.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { EstimateTag, cx } from "./primitives";

function useCountUp(target: number, ms = 600): [number, React.RefObject<HTMLDivElement>] {
  const ref = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(target);
  const done = useRef(false);
  useEffect(() => {
    const el = ref.current;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!el || reduce || done.current || typeof IntersectionObserver === "undefined") {
      setValue(target);
      return;
    }
    setValue(0);
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      done.current = true;
      const t0 = performance.now();
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / ms);
        setValue(target * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [target, ms]);
  return [value, ref];
}

export interface StatCellProps {
  index?: string;
  value: number | null;
  /** Render the animated number, e.g. (v) => v.toFixed(1). Defaults to integer with separators. */
  format?: (v: number) => string;
  prefix?: string;
  unit?: string;
  title: string;
  body?: ReactNode;
  estimate?: boolean;
  range?: string;
  info?: ReactNode; // an <InfoTip/>
  animate?: boolean;
  alt?: boolean;
  /** Smaller numbers, for a strip that sits under controls (feedback F-068). */
  compact?: boolean;
}

export function StatCell({ index, value, format, prefix, unit, title, body, estimate, range, info, animate = true, alt, compact }: StatCellProps) {
  const fmt = format ?? ((v: number) => Math.round(v).toLocaleString("en-GB"));
  const [v, ref] = useCountUp(value ?? 0);
  const shown = value == null ? "—" : fmt(animate ? v : value);
  return (
    <div ref={ref} className={cx("flex flex-col p-6 lg:p-8 min-h-[260px] lg:min-h-[380px] [container-type:inline-size]", alt ? "bg-dark-2" : "bg-dark")}>
      <div className="flex items-start justify-between gap-3">
        {index && <span className="t-mono text-dark-muted">{index}</span>}
        <span className="flex items-center gap-2">
          {estimate && <EstimateTag dark />}
          {info}
        </span>
      </div>
      <div className="pt-10 lg:pt-16">
        <div className="flex items-baseline gap-1">
          <span className="sr-only">{`${prefix ?? ""}${value == null ? "unknown" : fmt(value)}${unit ?? ""}`}</span>
          {prefix && <span className="t-unit" aria-hidden="true">{prefix}</span>}
          <span className={cx("t-stat", compact && "t-stat-compact")} aria-hidden="true">
            {shown}
          </span>
          {unit && <span className="t-unit" aria-hidden="true">{unit}</span>}
        </div>
        {/* The range sits under the body, so every cell's title starts on the same line (feedback F-043). */}
        <h3 className="text-white text-[18px] lg:text-[20px] font-medium mt-6 tracking-[-0.01em]">{title}</h3>
        {body && <p className="text-[15px] leading-snug text-dark-muted mt-2 [&_em]:not-italic [&_em]:text-white">{body}</p>}
        {range && <p className="t-mono !text-[12px] text-dark-muted mt-4">Range {range}</p>}
      </div>
    </div>
  );
}

export function StatStrip({ children, cols = 5 }: { children: ReactNode; cols?: 3 | 4 | 5 }) {
  const lg = cols === 5 ? "lg:grid-cols-5" : cols === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3";
  return (
    <div className={cx("grid grid-cols-1 sm:grid-cols-2 gap-px bg-dark-line border border-dark-line", lg)}>{children}</div>
  );
}
