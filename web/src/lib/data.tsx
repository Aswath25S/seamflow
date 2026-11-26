// Data loading. SPEC 13: core files first; checkers/groups/charts lazily when needed.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type {
  Assumptions,
  Charts,
  Checker,
  Envelope,
  Finding,
  Group,
  Industry,
  Meta,
  OpenQuestion,
  ProductType,
} from "../types";

export interface CoreData {
  meta: Meta;
  industries: Industry[];
  productTypes: ProductType[];
  findings: Finding[];
  assumptions: Assumptions;
  openQuestions: OpenQuestion[];
}
export interface HeavyData {
  checkers: Checker[];
  groups: Group[];
  charts: Charts;
}

interface DataState {
  core: CoreData | null;
  heavy: HeavyData | null;
  isMock: boolean;
  error: string | null;
  requestHeavy: () => void;
}

const Ctx = createContext<DataState | null>(null);
const base = `${import.meta.env.BASE_URL}data/`;

async function load<T>(file: string): Promise<Envelope<T>> {
  const res = await fetch(`${base}${file}`);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return (await res.json()) as Envelope<T>;
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [core, setCore] = useState<CoreData | null>(null);
  const [heavy, setHeavy] = useState<HeavyData | null>(null);
  const [mockFlags, setMockFlags] = useState<boolean[]>([]);
  const [error, setError] = useState<string | null>(null);
  const heavyStarted = useRef(false);

  useEffect(() => {
    Promise.all([
      load<Meta>("meta.json"),
      load<Industry[]>("industries.json"),
      load<ProductType[]>("product_types.json"),
      load<Finding[]>("findings.json"),
      load<Assumptions>("assumptions.json"),
      load<OpenQuestion[]>("open_questions.json"),
    ])
      .then(([meta, industries, productTypes, findings, assumptions, openQuestions]) => {
        setMockFlags((f) => [...f, ...[meta, industries, productTypes, findings, assumptions, openQuestions].map((e) => !!e._mock)]);
        setCore({
          meta: meta.data,
          industries: industries.data,
          productTypes: productTypes.data,
          findings: findings.data,
          assumptions: assumptions.data,
          openQuestions: openQuestions.data,
        });
      })
      .catch((e: unknown) => setError(String(e)));
  }, []);

  const requestHeavy = useCallback(() => {
    if (heavyStarted.current) return;
    heavyStarted.current = true;
    Promise.all([load<Checker[]>("checkers.json"), load<Group[]>("groups.json"), load<Charts>("charts.json")])
      .then(([checkers, groups, charts]) => {
        setMockFlags((f) => [...f, !!checkers._mock, !!groups._mock, !!charts._mock]);
        setHeavy({ checkers: checkers.data, groups: groups.data, charts: charts.data });
      })
      .catch((e: unknown) => setError(String(e)));
  }, []);

  const value = useMemo(
    () => ({ core, heavy, isMock: mockFlags.some(Boolean), error, requestHeavy }),
    [core, heavy, mockFlags, error, requestHeavy],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useData outside DataProvider");
  return v;
}

/** Ask for checkers/groups/charts when `ref` comes within ~1 viewport of the screen. */
export function useHeavyWhenNear(ref: React.RefObject<Element | null>, eager = false): HeavyData | null {
  const { heavy, requestHeavy } = useData();
  useEffect(() => {
    if (heavy) return;
    if (eager) return requestHeavy();
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return requestHeavy();
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          requestHeavy();
          io.disconnect();
        }
      },
      { rootMargin: "100% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, heavy, eager, requestHeavy]);
  return heavy;
}
