import type { CSSProperties } from "react";

import { accentVar, rarityVar } from "@/styles";
import { formatInt } from "@/utils";

import type { BoardRow } from "../adapters";
import styles from "../css/podium.module.css";
import { PlayerFace } from "./boardParts";

const medals = [accentVar("gold"), rarityVar("silver"), rarityVar("bronze")] as const;
const places = ["1ST", "2ND", "3RD"] as const;

/** The board's top three, arranged 2–1–3 on stepped platforms. */
export function PodiumStage({
  entries,
  selfName,
}: {
  entries: BoardRow[];
  /** The signed-in player's name, so their place is marked. */
  selfName?: string;
}) {
  const [first, second, third] = entries;
  if (!first || !second || !third) return null;
  return (
    <section className={styles.stage} aria-label="Top three">
      <ol className={styles.podium}>
        {[second, first, third].map((entry, column) => {
          const place = column === 1 ? 0 : column === 0 ? 1 : 2;
          const champion = place === 0;
          const self = entry.name === selfName;
          return (
            <li
              key={entry._id}
              value={entry.rank}
              className={styles.column}
              data-place={place + 1}
              data-self={self || undefined}
              style={
                {
                  "--podium-medal": medals[place],
                  "--podium-delay": `${champion ? 120 : place === 1 ? 60 : 0}ms`,
                } as CSSProperties
              }
            >
              <div className={styles.winner}>
                <span className={styles.crownSlot}>{champion && <Crown />}</span>
                <span className={styles.portrait}>
                  <PlayerFace size={champion ? 80 : 60} src={entry.avatarUrl} ring={medals[place]} />
                </span>
                <strong className={styles.name}>
                  {entry.name} {self && <small className={styles.youTag}>YOU</small>}
                </strong>
              </div>
              <span className={`${styles.score} ds-tabular`}>
                {formatInt(entry.xp)}
                <small>XP</small>
              </span>
              <div className={styles.platform}>
                <span className={styles.place}>{places[place]}</span>
                <span className={styles.platformStripes} aria-hidden />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Crown() {
  return (
    <svg aria-hidden width="36" height="27" viewBox="0 0 30 22" className={styles.crown}>
      <path fill="currentColor" d="M2 6l6.5 5L15 2l6.5 9L28 6l-2.5 11h-21z" />
      <path fill="currentColor" d="M4.5 18.5h21v3h-21z" />
      <circle cx="15" cy="12" r="1.8" fill="var(--ds-color-background-primary)" />
    </svg>
  );
}
