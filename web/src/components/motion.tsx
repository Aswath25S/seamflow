// Smooth open/close for every dropdown, panel and popover (builder feedback F-006, F-009).
// One timing for the whole site; prefers-reduced-motion turns it all off (styles/index.css).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "./primitives";

export const MOTION_MS = 320;

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Keep something mounted while it animates out.
 * mounted: render it at all; shown: the "open" styles apply; settled: fully open (animation over).
 */
export function usePresence(open: boolean, ms = MOTION_MS) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(open);
  const [settled, setSettled] = useState(open);
  // 1. Opening mounts it (closed); closing un-styles it, then unmounts once the animation is over.
  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    setSettled(false);
    setShown(false);
    const t = setTimeout(() => setMounted(false), reducedMotion() ? 0 : ms);
    return () => clearTimeout(t);
  }, [open, ms]);
  // 2. Only after it has been painted closed does it switch to open, so the browser animates the change.
  //    (Waiting a fixed two frames after the click wasn't enough when the new content was slow to render.)
  useEffect(() => {
    if (!open || !mounted || shown) return;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => setShown(true));
    });
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
    };
  }, [open, mounted, shown]);
  // 3. Fully open: overflow can be visible again (tooltips inside an open panel).
  useEffect(() => {
    if (!open || !shown) return;
    const t = setTimeout(() => setSettled(true), (reducedMotion() ? 0 : ms) + 40);
    return () => clearTimeout(t);
  }, [open, shown, ms]);
  return { mounted, shown, settled };
}

/** Height + opacity animation for accordions and "show more" panels, on open and on close. */
export function Collapse({ open, id, className, children }: { open: boolean; id?: string; className?: string; children: ReactNode }) {
  const { mounted, shown, settled } = usePresence(open);
  // While closing, keep showing what was there, so the content doesn't change as it folds away.
  const last = useRef<ReactNode>(children);
  if (open) last.current = children;
  if (!mounted) return null;
  return (
    <div id={id} className={cx("slide-open", className)} data-shown={shown || undefined} data-settled={settled || undefined} aria-hidden={!open || undefined}>
      <div className="slide-open-inner">{open ? children : last.current}</div>
    </div>
  );
}

/** Fades new content in when it replaces old content in the same place (key it on what changed). */
export function FadeIn({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("fade-in", className)}>{children}</div>;
}
