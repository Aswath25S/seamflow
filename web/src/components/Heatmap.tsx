// Hairline-grid heatmap: rows = groups, columns = industries; shade = accent at opacity scaled
// by number of checkers. Extra columns: countries and platform-deal range. Scrolls on mobile.
import type { Checker, Group, Industry } from "../types";
import { formatRange } from "../lib/format";
import { TypeTag, cx } from "./primitives";

export function Heatmap({
  groups,
  industries,
  checkers,
  onRow,
  selected,
}: {
  groups: Group[];
  industries: Industry[];
  checkers: Checker[];
  onRow: (g: Group) => void;
  selected?: string;
}) {
  const counts = new Map<string, number>();
  for (const c of checkers) for (const ind of c.industryIds) counts.set(`${c.parentGroupId}|${ind}`, (counts.get(`${c.parentGroupId}|${ind}`) ?? 0) + 1);
  const max = Math.max(1, ...counts.values());

  return (
    <div className="relative">
      <p className="lg:hidden t-eyebrow !text-[11px] text-muted mb-2 text-right">Scroll →</p>
      <div className="scroll-x border border-line" tabIndex={0} role="region" aria-label="Group deal heatmap, scrolls horizontally">
        <table className="w-full min-w-[920px] border-collapse text-[14px]">
          <caption className="sr-only">
            Checkers per group and industry, with countries and estimated group-deal range. Select a row for details.
          </caption>
          <thead>
            <tr className="t-eyebrow !text-[11px] text-muted text-left">
              <th scope="col" className="sticky left-0 bg-white z-10 px-4 py-3 font-medium border-b border-r border-line min-w-[150px] lg:min-w-[240px]">
                Group
              </th>
              {industries.map((i) => (
                <th key={i.id} scope="col" className="px-2 py-3 font-medium border-b border-r border-line text-center align-bottom w-[88px]">
                  <span className="block leading-tight">{i.name.replace(/ &.*$/, "").replace(/,.*$/, "")}</span>
                </th>
              ))}
              <th scope="col" className="px-3 py-3 font-medium border-b border-r border-line text-right">
                Countries
              </th>
              <th scope="col" className="px-3 py-3 font-medium border-b border-line text-right whitespace-nowrap">
                Group deal · est.
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr
                key={g.id}
                className={cx("group cursor-pointer", selected === g.id && "bg-accent-soft")}
                onClick={() => onRow(g)}
              >
                <th scope="row" className="sticky left-0 bg-white group-hover:bg-surface z-10 px-4 py-3 border-b border-r border-line text-left font-normal">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRow(g);
                    }}
                    className="text-ink text-left hover:text-accent-strong block w-full min-h-[24px] leading-snug"
                  >
                    {g.name}
                  </button>
                  <span className="mt-1 inline-block">
                    <TypeTag type={g.checkerType} />
                  </span>
                </th>
                {industries.map((i) => {
                  const n = counts.get(`${g.id}|${i.id}`) ?? 0;
                  return (
                    <td key={i.id} className="border-b border-r border-line p-0 text-center">
                      <span
                        className="flex items-center justify-center h-14 t-mono !text-[13px]"
                        style={{
                          background: n ? `rgba(143,168,245,${0.15 + 0.85 * (n / max)})` : "transparent",
                          color: n / max > 0.6 ? "#0b1220" : "var(--ink-2)",
                        }}
                      >
                        {n || <span className="text-line">·</span>}
                      </span>
                    </td>
                  );
                })}
                <td className="border-b border-r border-line px-3 text-right t-mono !text-[13px] text-ink">{g.countries.length}</td>
                <td className="border-b border-line px-3 text-right t-mono !text-[13px] text-ink whitespace-nowrap">{formatRange(g.platformDealEur)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
