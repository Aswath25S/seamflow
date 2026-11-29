// Closing link on each page to the next one (D-42), so the pages read in order like the old single page.
import { nextPage, PAGES } from "../lib/route";

export function NextPage({ path }: { path: string }) {
  const next = nextPage(path) ?? PAGES[0];
  const last = !nextPage(path);
  return (
    <nav aria-label="Next page" className="border-t border-line bg-bg">
      <div className="container-x">
        <a
          href={next.path}
          className="group grid grid-cols-1 lg:grid-cols-12 border-x border-line px-5 lg:px-10 py-10 lg:py-14 hover:bg-surface ease transition-colors"
        >
          <span className="lg:col-span-3 t-eyebrow text-muted mb-3 lg:mb-0">{last ? "Back to the start" : "Next"}</span>
          <span className="lg:col-span-8">
            <span className="block text-ink text-[28px] lg:text-[40px] leading-tight tracking-[-0.02em] group-hover:text-accent-strong ease transition-colors">
              {next.label}
            </span>
            <span className="block mt-2 text-[16px] text-ink-2">{next.blurb}</span>
          </span>
          <span aria-hidden="true" className="hidden lg:flex lg:col-span-1 items-center justify-end text-[28px] text-muted group-hover:text-ink">
            →
          </span>
        </a>
      </div>
    </nav>
  );
}
