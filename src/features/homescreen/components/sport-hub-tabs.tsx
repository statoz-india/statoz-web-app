"use client";

import type { CSSProperties, KeyboardEvent } from "react";

import { sportModuleFor } from "@/config/sports";
import { accentVar } from "@/styles";
import { FlameIcon } from "@/lib/icons";

import type { SportHubSelection } from "../types";
import { SportIcon } from "./sport-icon";

export type SportHubTabsProps = {
  /** The tabs, in the API's order. */
  destinations: SportHubSelection[];
  selected: SportHubSelection;
  onSelect: (selection: SportHubSelection) => void;
};

/*
 * Two clipped layers paint a one-pixel outline: an inset border would be cut
 * off by the clip-path at the chamfered corners.
 */
const chip = [
  "relative isolate grid min-h-11 min-w-11 shrink-0 place-items-center px-2 transition-colors duration-200 motion-reduce:transition-none",
  "before:absolute before:inset-x-0 before:inset-y-1.5 before:-z-20 before:[clip-path:var(--ds-clip-chip)] before:content-['']",
  "after:absolute after:inset-x-px after:inset-y-[calc(--spacing(1.5)+1px)] after:-z-10 after:[clip-path:var(--ds-clip-chip)] after:content-['']",
  "focus-visible:outline-(--chip-accent) focus-visible:-outline-offset-3",
].join(" ");

const chipActive =
  "text-(--chip-accent) before:bg-(--chip-accent) after:bg-[color-mix(in_srgb,var(--chip-accent)_14%,var(--ds-color-background-muted))]";

const chipIdle =
  "text-muted before:bg-line-muted after:bg-surface-muted hover:text-subtle hover:before:bg-line-strong";

const labelOf = (tab: SportHubSelection) =>
  tab === "trending" ? "Trending" : sportModuleFor(tab).label;

/** Browse strip above the feed: one outlined chip for each entry the API sent. */
export function SportHubTabs({
  destinations,
  selected,
  onSelect,
}: SportHubTabsProps) {
  const selectedIndex = destinations.indexOf(selected);
  const accent = accentVar(
    selected === "trending" ? "cyan" : sportModuleFor(selected).accent,
  );

  function moveSelection(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = destinations.length - 1;
    const next =
      event.key === "ArrowRight" ? (index + 1) % destinations.length
      : event.key === "ArrowLeft" ? (index + last) % destinations.length
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (next === null) return;

    event.preventDefault();
    const tabs =
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs?.[next]?.focus();
    const tab = destinations[next];
    if (tab !== undefined) onSelect(tab);
  }

  return (
    <div className="w-full min-w-0 border-y border-line-subtle bg-background/92 px-4 sm:px-6">
      <div
        role="tablist"
        aria-label="Browse by sport"
        className="mx-auto flex w-full max-w-6xl gap-1 overflow-x-auto py-2 scrollbar-none"
        style={{ "--chip-accent": accent } as CSSProperties}
      >
        {destinations.map((tab, index) => {
          const active = index === selectedIndex;
          const label = labelOf(tab);
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-label={label}
              title={label}
              aria-selected={active}
              tabIndex={index === Math.max(selectedIndex, 0) ? 0 : -1}
              onClick={() => onSelect(tab)}
              onKeyDown={(event) => moveSelection(event, index)}
              className={`${chip} ${active ? chipActive : chipIdle}`}
            >
              {tab === "trending" ? (
                <FlameIcon size={21} />
              ) : (
                <SportIcon sport={tab} size={21} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
