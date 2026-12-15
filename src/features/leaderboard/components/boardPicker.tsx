"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";

import { sportModuleFor, type Sport } from "@/config/sports";
import { InputField } from "@/lib/components/input-fields";
import { CheckIcon } from "@/lib/icons";
import { accentVar } from "@/styles";

import { OVERALL, tournamentMark, type BoardChoice } from "../adapters";
import styles from "../css/board.module.css";
import { SportGlyph } from "./boardParts";

export type PickerTournament = { code: string; name: string };
export type PickerGroup = { sport: Sport; tournaments: PickerTournament[] };

type Option = { tournament: PickerTournament | null; label: string };

/**
 * Every board in one list, grouped under its sport in the sport's accent: the
 * sport-wide board first, then its tournaments. Sits in the rail on desktop and
 * in a drawer on smaller screens.
 */
export function BoardPicker({
  groups,
  choice,
  onSelect,
}: {
  groups: PickerGroup[];
  choice: BoardChoice;
  onSelect: (choice: BoardChoice) => void;
}) {
  const [query, setQuery] = useState("");
  const baseId = useId();
  const list = useRef<HTMLDivElement>(null);
  const activeKey = `${choice.sport}:${choice.tournament?.code ?? ""}`;

  // Keeps the open board in view inside the list.
  useEffect(() => {
    list.current
      ?.querySelector<HTMLElement>("[aria-current]")
      ?.scrollIntoView({ block: "nearest" });
  }, [activeKey]);

  const needle = query.trim().toLocaleLowerCase();
  const shown = groups
    .map(({ sport, tournaments }) => {
      const sportLabel = sportModuleFor(sport).label.toUpperCase();
      const options: Option[] = [
        { tournament: null, label: OVERALL },
        ...tournaments.map((tournament) => ({ tournament, label: tournament.name })),
      ];
      const sportMatches = sportLabel.toLocaleLowerCase().includes(needle);
      return {
        sport,
        sportLabel,
        options: options.filter(
          (option) =>
            !needle || sportMatches || option.label.toLocaleLowerCase().includes(needle),
        ),
      };
    })
    .filter((group) => group.options.length > 0);

  return (
    <nav aria-label="Leaderboard boards" className={`${styles.picker} grid min-w-0 gap-2 p-2.5`}>
      <InputField
        label="Search leagues"
        hideLabel
        type="search"
        placeholder="Find a league"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div ref={list} className={`${styles.boardList} grid gap-0.5`}>
        {shown.map(({ sport, sportLabel, options }) => {
          const headingId = `${baseId}-${sport}`;
          return (
            <div
              key={sport}
              role="group"
              aria-labelledby={headingId}
              className="grid gap-0.5 not-first:mt-2"
              style={{ "--sport-accent": accentVar(sportModuleFor(sport).accent) } as CSSProperties}
            >
              <p id={headingId} className={styles.sportHeading}>
                <SportGlyph sport={sport} size={14} aria-hidden />
                {sportLabel}
              </p>
              {options.map(({ tournament, label }) => {
                const active =
                  choice.sport === sport &&
                  (choice.tournament?.code ?? null) === (tournament?.code ?? null);
                return (
                  <button
                    key={tournament?.code ?? OVERALL}
                    type="button"
                    className={styles.boardOption}
                    aria-current={active ? "true" : undefined}
                    onClick={() => onSelect({ sport, tournament })}
                  >
                    <span className={styles.optionMark} aria-hidden>
                      {tournament ? (
                        tournamentMark(tournament.code, tournament.name)
                      ) : (
                        <SportGlyph sport={sport} size={20} />
                      )}
                    </span>
                    <strong className="min-w-0 flex-1 font-display text-2xs font-bold tracking-label wrap-anywhere">
                      {label}
                    </strong>
                    {active && <CheckIcon size={16} aria-hidden />}
                  </button>
                );
              })}
            </div>
          );
        })}
        {shown.length === 0 && (
          <p role="status" className="p-4 text-sm text-muted">
            No leagues match. Try another name.
          </p>
        )}
      </div>
    </nav>
  );
}
