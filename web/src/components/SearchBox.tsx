// Square search input over checkers and groups. Arrow keys move, Enter opens, Esc clears.
import { useId, useMemo, useRef, useState } from "react";
import { search } from "../lib/search";
import { countryName } from "../lib/format";
import type { Checker, Group } from "../types";
import { usePresence } from "./motion";
import { cx } from "./primitives";

type Result = { kind: "checker"; item: Checker } | { kind: "group"; item: Group };

export function SearchBox({
  checkers,
  groups,
  query,
  onQuery,
  onPick,
  groupName,
}: {
  checkers: Checker[] | null;
  groups: Group[] | null;
  query: string;
  onQuery: (q: string) => void;
  onPick: (r: Result) => void;
  groupName: (id: string) => string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(false);

  const results = useMemo<{ checkers: Checker[]; groups: Group[] }>(() => {
    if (!checkers || !groups) return { checkers: [], groups: [] };
    return {
      checkers: search(checkers, query, (c) => [c.name, c.nbNumber ?? "", groupName(c.parentGroupId)], 6),
      groups: search(groups.filter((g) => g.nCheckers > 1), query, (g) => [g.name], 4),
    };
  }, [checkers, groups, query, groupName]);

  const flat: Result[] = [
    ...results.checkers.map((item) => ({ kind: "checker" as const, item })),
    ...results.groups.map((item) => ({ kind: "group" as const, item })),
  ];
  const open = focused && query.trim().length > 0;
  const list = usePresence(open, 220);

  function pick(r: Result) {
    onPick(r);
    setFocused(false);
    input.current?.blur();
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(flat.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      if (flat[active]) pick(flat[active]);
    } else if (e.key === "Escape") {
      onQuery("");
      setActive(0);
    }
  }

  const optionId = (i: number) => `${id}-opt-${i}`;
  let idx = -1;
  const renderGroup = (label: string, rows: Result[]) =>
    rows.length > 0 && (
      <li role="presentation">
        <p className="t-eyebrow !text-[11px] text-muted px-4 pt-3 pb-2">{label}</p>
        <ul role="presentation" className="list-none m-0 p-0">
          {rows.map((r) => {
            idx++;
            const i = idx;
            return (
              <li
                key={`${r.kind}-${r.item.id}`}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(r)}
                onMouseEnter={() => setActive(i)}
                className={cx("px-4 py-2 cursor-pointer flex justify-between gap-3", i === active && "bg-accent-soft")}
              >
                <span className="text-ink text-[15px] truncate">{r.item.name}</span>
                <span className="text-muted text-[12px] t-eyebrow !text-[11px] shrink-0">
                  {r.kind === "checker" ? countryName(r.item.country) : `${r.item.nCheckers} checkers`}
                </span>
              </li>
            );
          })}
        </ul>
      </li>
    );

  return (
    <div className="relative w-full lg:mt-0">
      <label htmlFor={id} className="t-eyebrow !text-[12px] text-muted block mb-2">
        Search checkers and groups
      </label>
      <div className="flex border border-line focus-within:border-ink bg-white">
        <input
          ref={input}
          id={id}
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-activedescendant={open && flat[active] ? optionId(active) : undefined}
          autoComplete="off"
          placeholder={checkers ? "Name, NB number or group" : "Loading…"}
          value={query}
          onChange={(e) => {
            onQuery(e.target.value);
            setActive(0);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={onKey}
          className="flex-1 h-12 px-4 text-[16px] text-ink bg-transparent outline-none placeholder:text-muted"
        />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => onQuery("")} className="px-4 text-muted hover:text-ink">
            ×
          </button>
        )}
      </div>
      {list.mounted && (
        <ul id={`${id}-list`} role="listbox" data-shown={list.shown || undefined} className="pop absolute z-30 left-0 right-0 mt-px bg-white border border-line shadow-[0_8px_30px_rgba(0,0,0,0.08)] max-h-[360px] overflow-auto list-none m-0 p-0 pb-2">
          {flat.length === 0 ? (
            <li className="px-4 py-4 text-[14px] text-muted">No checkers match. Clear the search to see all.</li>
          ) : (
            <>
              {renderGroup("Checkers", flat.filter((r) => r.kind === "checker"))}
              {renderGroup("Groups", flat.filter((r) => r.kind === "group"))}
            </>
          )}
        </ul>
      )}
    </div>
  );
}
