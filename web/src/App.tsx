import { useEffect, useLayoutEffect, useRef } from "react";
import { DataProvider, useData, type CoreData } from "./lib/data";
import { parse } from "./lib/url";
import { SITE_TITLE, installLinkHandler, navigate, oldPathTarget, pageFor, pageForId, scrollWhenReady, usePath } from "./lib/route";
import { Nav } from "./components/Nav";
import { MockBanner } from "./components/misc";
import { NextPage } from "./components/NextPage";
import { Hero, IndustryLinks, KeyNumbers } from "./sections/Top";
import { Explorer } from "./sections/Explorer";
import { Pain, PlatformDeals, Targets } from "./sections/Middle";
import { AboutSection, Charts, Footer, Market, Method, OpenQuestions } from "./sections/Bottom";
import { PageHero } from "./sections/PageHero";

// Seven pages (DECISIONS D-43); sections keep their ids, so anchors and shared links still work.
function PageSections({ path, core }: { path: string; core: CoreData }) {
  switch (path) {
    case "/checkers":
      return <Explorer core={core} />;
    case "/bottlenecks":
      return <Pain core={core} />;
    case "/targets":
      return (
        <>
          <Targets core={core} />
          <PlatformDeals core={core} />
        </>
      );
    case "/market":
      return (
        <>
          <Market core={core} />
          <Charts core={core} />
        </>
      );
    case "/method":
      return (
        <>
          <Method core={core} />
          <OpenQuestions core={core} />
        </>
      );
    case "/about":
      return <AboutSection />;
    default:
      return (
        <>
          <Hero core={core} />
          <KeyNumbers core={core} />
          <IndustryLinks core={core} />
        </>
      );
  }
}

/** Links from earlier versions open the page that now holds them: one-page links (`/?industry=x#explore`,
 *  `/#method`) and the D-42 paths (`/explore`, `/where-to-sell`). */
function legacyTarget(): string | null {
  const { pathname, search, hash } = window.location;
  const moved = oldPathTarget(pathname);
  if (moved) {
    const page = hash ? pageForId(hash.slice(1)) : null;
    return `${page ?? moved}${search}${hash}`;
  }
  if (pathname.replace(/\/+$/, "") !== "") return null;
  if (hash) {
    const page = pageForId(hash.slice(1));
    return page && page !== "/" ? `${page}${search}${hash}` : null;
  }
  const u = parse(search);
  const id = u.industry || u.product || u.checker || u.q ? "explore" : u.group ? "groups" : u.f_industry || u.f_country || u.f_type || u.f_size || u.uk ? "targets" : u.e || u.p || u.s || u.preset ? "market" : null;
  return id ? `${pageForId(id)}${search}#${id}` : null;
}

function Page() {
  const { core, isMock, error } = useData();
  const path = usePath();
  const page = pageFor(path);
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

  useEffect(() => installLinkHandler(), []);

  useEffect(() => {
    const to = legacyTarget();
    if (to) navigate(to, { replace: true });
  }, []);

  useEffect(() => {
    document.title = page.path === "/" ? SITE_TITLE : `${page.label} · ${SITE_TITLE}`;
  }, [page]);

  // On every page change (and once the data is in): go to the #section, or to the top. A layout effect,
  // so the reset happens inside the page cross-fade rather than after it.
  useLayoutEffect(() => {
    if (!core) return;
    const hash = window.location.hash.slice(1);
    if (hash) scrollWhenReady(hash);
    else if (!first.current) {
      // Instant, not smooth: the site's smooth scrolling (for anchors) made new pages glide up from
      // mid-page (feedback F-037).
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      main.current?.focus({ preventScroll: true }); // screen readers start at the new page
    }
    first.current = false;
  }, [core, path]);

  return (
    <>
      {isMock && <MockBanner />}
      <Nav path={path} />
      <main id="main" ref={main} tabIndex={-1} className="outline-none">
        {error && (
          <p role="alert" className="container-x py-10 text-capacity">
            Couldn't load the data: {error}
          </p>
        )}
        {!core ? (
          <div className="container-x py-40 text-muted" aria-busy="true">
            Loading the map…
          </div>
        ) : (
          <>
            {/* Each page fades in from the top (F-037); the nav and footer stay still. */}
            <div key={path} className="fade-in">
              <PageHero path={path} core={core} />
              <PageSections path={path} core={core} />
              <NextPage path={path} />
            </div>
          </>
        )}
      </main>
      <Footer snapshot={core?.meta.snapshotDate} />
    </>
  );
}

export function App() {
  return (
    <DataProvider>
      <Page />
    </DataProvider>
  );
}
