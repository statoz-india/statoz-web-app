"use client";

import { formatKickoffTime, formatMatchDate, formatOzCompact } from "@/utils";

import type { SportMatch } from "../types";
import styles from "../css/match-detail.module.css";
import { useCountdown } from "./match-stats/match-summary-header";

/** The match's state, as the side panel words it. */
function statusOf(match: SportMatch): string {
  if (match.status === "live") {
    return match.liveMinute == null ? "LIVE NOW" : `LIVE ${match.liveMinute}'`;
  }
  if (match.status === "postponed") return match.statusLabel ?? "POSTPONED";
  if (match.status === "finished") {
    if (match.statusLabel && match.statusLabel !== "RESULT") return match.statusLabel;
    return match.finish ? `FINAL · ${match.finish}` : "FINAL";
  }
  return "UPCOMING";
}

/**
 * The panel beside the tabs on a wide screen: the competition, the match's
 * state, when it starts and the Oz on its markets. Below 1024px the header
 * carries these instead.
 */
export function MatchDetailContext({ match }: { match: SportMatch }) {
  const countdown = useCountdown(match);
  return (
    <aside className={styles.contextRail} aria-label="Match context">
      <section className={styles.contextPanel}>
        <span className={styles.contextEyebrow}>MATCH INTEL</span>
        <h2>{match.leagueLabel}</h2>
        <dl className={styles.contextFacts}>
          <div>
            <dt>STATUS</dt>
            <dd>{statusOf(match)}</dd>
          </div>
          {match.kickoff ? (
            <div>
              <dt>START</dt>
              <dd>
                <time dateTime={match.kickoff}>
                  {formatMatchDate(match.kickoff)} · {formatKickoffTime(match.kickoff)} IST
                </time>
              </dd>
            </div>
          ) : null}
          {countdown ? (
            <div>
              <dt>STARTS IN</dt>
              <dd>{countdown.replace(/^STARTS IN |^STARTING /, "")}</dd>
            </div>
          ) : null}
          {match.volumeOz ? (
            <div>
              <dt>VOLUME</dt>
              <dd>{formatOzCompact(match.volumeOz)} OZ</dd>
            </div>
          ) : null}
        </dl>
        {match.promo ? (
          <p className={styles.contextPromo}>{match.promo.toUpperCase()}</p>
        ) : null}
      </section>
    </aside>
  );
}
