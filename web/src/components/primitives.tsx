// Small building blocks: Eyebrow, SectionHeader, Button, ButtonGroup, Tag, Section, Accent.
import type { ButtonHTMLAttributes, ReactNode, AnchorHTMLAttributes } from "react";
import { DEPTH_LABEL, LEGAL_LABEL, TYPE_LABEL } from "../lib/format";
import type { CheckerType, Depth, LegalStatus, PainType } from "../types";

const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(" ");
export { cx };

// ---------- Eyebrow ----------
export function Eyebrow({ children, className, dark }: { children: ReactNode; className?: string; dark?: boolean }) {
  return <p className={cx("t-eyebrow", dark ? "text-dark-muted" : "text-muted", className)}>{children}</p>;
}

/** Renders "Text **accent phrase**." — the part inside ** is drawn in the accent colour. */
export function Accent({ text }: { text: string }) {
  const parts = text.split("**");
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <span key={i} className="accent-phrase">
            {p}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

// ---------- Section ----------
export function Section({
  id,
  dark,
  children,
  className,
  sectionRef,
  label,
}: {
  id: string;
  dark?: boolean;
  children: ReactNode;
  className?: string;
  sectionRef?: React.Ref<HTMLElement>;
  label?: string;
}) {
  return (
    <section
      id={id}
      ref={sectionRef}
      aria-label={label}
      className={cx("border-t hair", dark ? "section-dark on-dark" : "bg-bg", className)}
    >
      {children}
    </section>
  );
}

// ---------- SectionHeader ----------
export function SectionHeader({
  eyebrow,
  title,
  note,
  dark,
  right,
}: {
  eyebrow: string;
  title: string;
  note?: ReactNode;
  dark?: boolean;
  right?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-4 lg:grid-cols-12 gap-x-6 gap-y-6 items-end mb-12 lg:mb-16">
      <div className="col-span-4 lg:col-span-8">
        <Eyebrow dark={dark} className="mb-5">
          {eyebrow}
        </Eyebrow>
        <h2 className={cx("t-h2", dark && "!text-white")}>
          <Accent text={title} />
        </h2>
      </div>
      {(note || right) && (
        <div className="col-span-4 lg:col-span-4 lg:justify-self-end w-full lg:max-w-sm">
          {note && <p className={cx("text-[15px] leading-snug", dark ? "text-dark-muted" : "text-muted")}>{note}</p>}
          {right}
        </div>
      )}
    </div>
  );
}

// ---------- Button ----------
type ButtonVariant = "primary" | "secondary" | "ghost-dark";
const buttonBase =
  "relative inline-flex items-center justify-center gap-2 h-[52px] px-6 t-eyebrow ease transition-colors whitespace-nowrap";
const variants: Record<ButtonVariant, string> = {
  primary: "bg-black text-white hover:bg-[#1f1f1f] pr-8 after:absolute after:right-0 after:top-0 after:bottom-0 after:w-1 after:bg-accent",
  secondary: "bg-white text-ink border border-black hover:bg-surface",
  "ghost-dark": "bg-transparent text-white border border-dark-line hover:border-white",
};

export function Button({
  variant = "primary",
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return <button type="button" className={cx(buttonBase, variants[variant], className)} {...rest} />;
}

export function LinkButton({
  variant = "primary",
  className,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: ButtonVariant }) {
  return <a className={cx(buttonBase, variants[variant], className)} {...rest} />;
}

/** Joined square buttons: no gap, shared edges. */
export function ButtonGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("inline-flex [&>*+*]:-ml-px", className)}>{children}</div>;
}

/** Joined toggle buttons (LIST/MAP, LOW/MID/HIGH). */
export function Toggle<T extends string>({
  options,
  value,
  onChange,
  dark,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  dark?: boolean;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex [&>*+*]:-ml-px">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={cx(
              "h-10 px-4 t-eyebrow !text-[12px] border ease transition-colors",
              dark
                ? on
                  ? "bg-white text-black border-white"
                  : "bg-transparent text-dark-muted border-dark-line hover:text-white"
                : on
                  ? "bg-black text-white border-black"
                  : "bg-white text-muted border-line hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// ---------- Tag ----------
export type TagVariant = "default" | "accent" | "capacity" | "competition" | "estimate" | "dark" | "dark-accent";
const tagStyles: Record<TagVariant, string> = {
  default: "border-line text-muted bg-white",
  accent: "border-accent-strong text-accent-strong bg-accent-soft",
  capacity: "border-capacity text-capacity bg-capacity-soft",
  competition: "border-competition text-competition bg-competition-soft",
  estimate: "border-dashed border-muted text-muted bg-white",
  dark: "border-dark-line text-dark-muted bg-transparent",
  "dark-accent": "border-accent text-accent bg-transparent",
};

export function Tag({ children, variant = "default", className }: { children: ReactNode; variant?: TagVariant; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center h-[22px] px-2 border text-[11px] font-medium tracking-[0.12em] uppercase whitespace-nowrap leading-none",
        tagStyles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function DepthTag({ depth, dark }: { depth: Depth; dark?: boolean }) {
  return <Tag variant={dark ? "dark" : depth === "full" ? "accent" : "default"}>{DEPTH_LABEL[depth]}</Tag>;
}
export function LegalTag({ legal, dark }: { legal: LegalStatus; dark?: boolean }) {
  return <Tag variant={dark ? "dark" : "default"}>{LEGAL_LABEL[legal]}</Tag>;
}
export function TypeTag({ type, dark }: { type: CheckerType; dark?: boolean }) {
  return <Tag variant={dark ? "dark" : "default"}>{TYPE_LABEL[type]}</Tag>;
}
export function PainTag({ pain, dark }: { pain: PainType; dark?: boolean }) {
  if (pain === "none") return null;
  // "Scarce" and "Crowded" everywhere on the site, not "capacity/competition pain" (feedback F-028, D-55).
  const text = pain === "capacity" ? "Scarce" : "Crowded";
  if (dark) return <Tag variant={pain === "capacity" ? "dark" : "dark-accent"} className={pain === "capacity" ? "!text-[#FDBA8C] !border-[#7c2d12]" : ""}>{text}</Tag>;
  return <Tag variant={pain}>{text}</Tag>;
}
export function EstimateTag({ dark }: { dark?: boolean }) {
  return <Tag variant={dark ? "dark" : "estimate"} className={dark ? "border-dashed" : ""}>Estimate</Tag>;
}

// ---------- Arrow ----------
export const Arrow = () => <span aria-hidden="true">↗</span>;
