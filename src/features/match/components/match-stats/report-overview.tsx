"use client";

import type { ReactNode } from "react";

import type {
  MatchDetailScoreboard,
  MatchDetailStat,
  SportMatch,
} from "@/features/match/types";
import { formatMatchDate } from "@/utils";

import styles from "../../css/match-report.module.css";
import { inkOn, reportColors } from "./football-momentum-chart";

/**
 * The cards the football and cricket reports are built from: where and when,
 * the top stats, and the grouped figures of the TEAM STATS section.
 */

export type Colors = { home: string; away: string };
type Side = "home" | "away";

/** One report card; `full` spans both columns of the report grid. */
export function OverviewCard({
  full = false,
  children,
}: {
  full?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`${styles.card} ${full ? styles.full : ""}`}>
      {children}
    </section>
  );
}

export function ReportHeading({ label }: { label: string }) {
  return <h3 className={styles.heading}>{label}</h3>;
}

/** The side ahead on a figure, if either is. */
const leadOf = (row: MatchDetailStat): Side | undefined =>
  row.homeValue > row.awayValue
    ? "home"
    : row.awayValue > row.homeValue
      ? "away"
      : undefined;

/* ---- Where and when ------------------------------------------------------- */

export function MatchInfoStrip({
  match,
  scoreboard,
}: {
  match: SportMatch;
  scoreboard: MatchDetailScoreboard;
}) {
  const { intel } = scoreboard;
  // The header already says a live match is on now.
  const when = match.status !== "live" ? match.kickoff : undefined;
  const toss = intel.facts.find((fact) => fact.label === "TOSS");
  const parts = [
    intel.competition,
    when ? (
      <time key="when" dateTime={when}>
        {formatMatchDate(when)}
      </time>
    ) : undefined,
    intel.venue,
    intel.attendance ? `${intel.attendance} attendance` : undefined,
    toss ? `Toss: ${toss.value}` : undefined,
  ].filter(Boolean);
  if (!parts.length) return null;
  return (
    <p className={`${styles.infoStrip} ${styles.full}`}>
      {parts.map((part, index) => (
        <span key={index}>{part}</span>
      ))}
    </p>
  );
}

/* ---- Top stats ------------------------------------------------------------ */

export function TopStats({
  match,
  rows,
  colors,
  onAllStats,
}: {
  match: SportMatch;
  rows: MatchDetailStat[];
  colors: Colors;
  onAllStats?: () => void;
}) {
  const possession = rows.find((row) => /possession/i.test(row.label));
  const rest = rows.filter((row) => row !== possession);
  return (
    <>
      <ReportHeading label="TOP STATS" />
      {possession ? (
        <div className={styles.possession}>
          <small>{possession.label}</small>
          <div
            className={styles.possessionBar}
            role="img"
            aria-label={`${possession.label}: ${match.home.name} ${possession.home}, ${match.away.name} ${possession.away}`}
          >
            <span
              style={{
                flexGrow: Math.max(possession.homeValue, 1),
                background: colors.home,
                color: inkOn(colors.home),
              }}
            >
              {possession.home}
            </span>
            <span
              style={{
                flexGrow: Math.max(possession.awayValue, 1),
                background: colors.away,
                color: inkOn(colors.away),
              }}
            >
              {possession.away}
            </span>
          </div>
        </div>
      ) : null}
      <ul className={styles.topRows}>
        {rest.map((row) => {
          const lead = leadOf(row);
          return (
            <li
              key={row.label}
              aria-label={`${row.label}: ${match.home.name} ${row.home}, ${match.away.name} ${row.away}`}
            >
              <StatValue value={row.home} color={lead === "home" ? colors.home : undefined} />
              <span>{row.label}</span>
              <StatValue value={row.away} color={lead === "away" ? colors.away : undefined} />
            </li>
          );
        })}
      </ul>
      {onAllStats ? (
        <button type="button" className={styles.allStats} onClick={onAllStats}>
          ALL TEAM STATS <span aria-hidden="true">→</span>
        </button>
      ) : null}
    </>
  );
}

/** The leading figure sits in a pill of its side's colour. */
function StatValue({ value, color }: { value: string; color?: string }) {
  return (
    <b
      className={styles.statValue}
      style={color ? { background: color, color: inkOn(color) } : undefined}
      aria-hidden="true"
    >
      {value}
    </b>
  );
}

/* ---- Team stats ----------------------------------------------------------- */

/** Every figure in its group, each row a split bar between the two sides. */
export function TeamStatGroups({
  match,
  scoreboard,
}: {
  match: SportMatch;
  scoreboard: MatchDetailScoreboard;
}) {
  const colors = reportColors(match);
  const groups = scoreboard.statGroups?.length
    ? scoreboard.statGroups
    : [{ title: "Team stats", stats: scoreboard.stats }];
  return (
    <>
      <div className={styles.statsLegend}>
        <b style={{ color: colors.home }}>{match.home.name}</b>
        <b style={{ color: colors.away }}>{match.away.name}</b>
      </div>
      {groups.map((group) => (
        <div key={group.title} className={styles.statGroup}>
          <h4>{group.title}</h4>
          <ul>
            {group.stats.map((row) => {
              const total = row.homeValue + row.awayValue;
              const lead = leadOf(row);
              return (
                <li
                  key={row.label}
                  aria-label={`${row.label}: ${match.home.name} ${row.home}, ${match.away.name} ${row.away}`}
                >
                  <span className={styles.statLine} aria-hidden="true">
                    <StatValue value={row.home} color={lead === "home" ? colors.home : undefined} />
                    <span>{row.label}</span>
                    <StatValue value={row.away} color={lead === "away" ? colors.away : undefined} />
                  </span>
                  <span className={styles.statSplit} aria-hidden="true">
                    <i
                      style={{
                        width: `${total ? (row.homeValue / total) * 100 : 0}%`,
                        background: colors.home,
                      }}
                    />
                    <i
                      style={{
                        width: `${total ? (row.awayValue / total) * 100 : 0}%`,
                        background: colors.away,
                      }}
                    />
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
}
