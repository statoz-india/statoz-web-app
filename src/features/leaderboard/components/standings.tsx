import type { CSSProperties } from "react";

import { TrophyIcon } from "@/lib/icons";
import { formatInt } from "@/utils";

import type { BoardRow } from "../adapters";
import styles from "../css/board.module.css";
import { PlayerFace } from "./boardParts";

/** The ranked rows below the podium, or every match while searching. */
export function Standings({
  entries,
  selfName,
}: {
  entries: BoardRow[];
  /** The signed-in player's name, so their row is marked. */
  selfName?: string;
}) {
  return (
    <div className="min-w-0">
      <div className={`${styles.tableRow} ${styles.tableHeading}`} aria-hidden>
        <span>RANK</span>
        <span>PLAYER</span>
        <span className="text-right">XP</span>
      </div>
      <ol aria-label="Leaderboard standings" start={entries[0]?.rank ?? 1}>
        {entries.map((entry, index) => {
          const self = entry.name === selfName;
          return (
            <li
              key={entry._id}
              value={entry.rank}
              className={`${styles.tableRow} ${styles.rankRow}`}
              data-rank={entry.rank}
              data-self={self || undefined}
              style={{ "--row-delay": `${Math.min(index, 12) * 28}ms` } as CSSProperties}
            >
              <span className={styles.rankNumber}>
                <span className="sr-only">Rank </span>
                {entry.rank <= 3 && <TrophyIcon size={15} aria-hidden />}
                <b>{entry.rank}</b>
              </span>
              <span className="flex min-h-11 min-w-0 items-center gap-2 sm:gap-2.5">
                <PlayerFace
                  size={32}
                  src={entry.avatarUrl}
                  ring={self ? "var(--leaderboard-accent)" : undefined}
                />
                <strong className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-semibold wrap-anywhere text-foreground sm:text-sm">
                  {entry.name}
                  {self && <small className={styles.youTag}>YOU</small>}
                </strong>
              </span>
              <strong className="text-right text-sm font-bold whitespace-nowrap ds-tabular sm:text-md">
                <span className="sr-only">XP: </span>
                {formatInt(entry.xp)}
              </strong>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * Where you stand on the open board. Sits in the rail on desktop and docks
 * above the bottom bar on smaller screens; either way it takes you to your row.
 */
export function YourStanding({ entry, onShow }: { entry: BoardRow; onShow: () => void }) {
  return (
    <button
      type="button"
      className={styles.standing}
      onClick={onShow}
      aria-label={`Your rank: ${entry.rank}, ${entry.name}, ${formatInt(entry.xp)} XP. Show on the board`}
    >
      <span className="min-w-11 shrink-0 font-display text-xl leading-none font-black text-(--leaderboard-accent) ds-tabular">
        #{entry.rank}
      </span>
      <PlayerFace size={36} src={entry.avatarUrl} ring="var(--leaderboard-accent)" />
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="font-display text-2xs leading-snug font-bold tracking-label whitespace-nowrap text-muted">
          YOUR RANK
        </span>
        <strong className="truncate text-sm text-foreground">{entry.name}</strong>
        <span className="text-sm leading-tight font-bold whitespace-nowrap text-foreground ds-tabular">
          {formatInt(entry.xp)} <small className="text-2xs text-muted">XP</small>
        </span>
      </span>
    </button>
  );
}
