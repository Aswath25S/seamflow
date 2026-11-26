import { useEffect, useRef } from "react";
import { DataProvider, useData } from "./lib/data";
import { parse, scrollToId } from "./lib/url";
import { Nav } from "./components/Nav";
import { MockBanner } from "./components/misc";
import { Hero, HowToRead, KeyNumbers } from "./sections/Top";
import { Explorer } from "./sections/Explorer";
import { Pain, PlatformDeals, Targets } from "./sections/Middle";
import { AboutSection, Charts, Market, Method, OpenQuestions } from "./sections/Bottom";

function Page() {
  const { core, isMock, error } = useData();
  const restored = useRef(false);

  // A shared link restores the view: explorer params scroll to #explore, a group to #groups.
  useEffect(() => {
    if (!core || restored.current) return;
    restored.current = true;
    if (window.location.hash) return; // the browser handles explicit anchors
    const u = parse(window.location.search);
    const target = u.industry || u.product || u.checker || u.q ? "explore" : u.group ? "groups" : u.f_industry || u.f_country || u.f_type || u.f_size || u.uk ? "targets" : u.e || u.p || u.s || u.preset ? "market" : null;
    if (target) requestAnimationFrame(() => scrollToId(target));
  }, [core]);

  // Re-apply a #hash once content exists (the page renders after data loads).
  useEffect(() => {
    if (core && window.location.hash) requestAnimationFrame(() => document.getElementById(window.location.hash.slice(1))?.scrollIntoView());
  }, [core]);

  return (
    <>
      {isMock && <MockBanner />}
      <Nav />
      <main>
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
            <Hero core={core} />
            <KeyNumbers core={core} />
            <HowToRead core={core} />
            <Explorer core={core} />
            <Pain core={core} />
            <PlatformDeals core={core} />
            <Targets core={core} />
            <Market core={core} />
            <Charts core={core} />
            <Method core={core} />
            <OpenQuestions core={core} />
            <AboutSection />
          </>
        )}
      </main>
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
