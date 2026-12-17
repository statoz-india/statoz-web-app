"use client";

import Image from "next/image";

import { IMAGES } from "@/config/images";
import type { SportMatch, SportTeam } from "@/features/match/types";
import { useNow } from "@/hooks/useNow";
import { CalendarIcon } from "@/lib/icons";
import { formatKickoffTime, formatMatchDate, formatOzCompact } from "@/utils";

import styles from "../../css/match-detail.module.css";
import { TeamBadge } from "../team-badge";

/**
 * The fixture, above the tabs: the clock or the minute, the two badges either
 * side of the score, and the teams' colours as a split rule under them.
 *
 * Cricket reads differently and says so: an innings does not fit a score
 * slot, so it sits under each side's name and the middle carries only "vs".
 * Below 1024px, where the page has no side panel, the kick-off, the Oz traded
 * and the quiz promo follow as one line.
 */
export function MatchSummaryHeader({ match }: { match: SportMatch }) {
  if (match.sport === "racing") {
    return <GrandPrixSummary match={match} />;
  }

  const cricket = match.sport === "cricket";
  const basketball = match.sport === "basketball";
  const hasScore = match.homeScore != null || match.awayScore != null;
  const score = (
    <span className={`${styles.summaryScore} ${hasScore ? "" : styles.summaryScoreEmpty}`}>
      {hasScore ? `${match.homeScore ?? "-"} - ${match.awayScore ?? "-"}` : "-"}
    </span>
  );

  return (
    <section
      className={`${styles.summary} ${basketball ? styles.summaryBasketball : ""}`}
      aria-label="Match summary"
    >
      <div className={styles.summaryBracket}>
        <time
          dateTime={match.status === "scheduled" ? match.kickoff : undefined}
          className={styles.summaryStatus}
          style={{ color: statusColor(match) }}
        >
          {statusText(match)}
        </time>

        <div className={`${styles.summaryTeams} ${basketball ? styles.summaryTeamsStacked : ""}`}>
          {basketball ? (
            <>
              <TeamIdentity team={match.home} />
              {score}
              <TeamIdentity team={match.away} alignEnd />
            </>
          ) : (
            <>
              <TeamBadge team={match.home} size={44} />
              <TeamDetails team={match.home} score={match.homeScore} cricket={cricket} />
              {cricket ? <span className={styles.summaryVs}>vs</span> : score}
              <TeamDetails team={match.away} score={match.awayScore} cricket={cricket} alignEnd />
              <TeamBadge team={match.away} size={44} />
            </>
          )}
        </div>

        <div className={styles.summarySplit} aria-hidden>
          <span style={{ background: match.home.color }} />
          <span style={{ background: match.away.color, opacity: 0.92 }} />
        </div>

        <div className="lg:hidden">
          {match.kickoff ? <Kickoff match={match} /> : null}
          <Volume match={match} />
          {match.promo ? (
            <p className="mt-3 border border-gold/35 bg-gold/8 px-3 py-2.5 text-center font-display text-xs font-black tracking-wide text-gold">
              {match.promo.toUpperCase()}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** Basketball's crest sits above the name, with both sides flanking the score. */
function TeamIdentity({ team, alignEnd = false }: { team: SportTeam; alignEnd?: boolean }) {
  return (
    <span className={`${styles.summaryIdentity} ${alignEnd ? styles.summaryIdentityEnd : ""}`}>
      <TeamBadge team={team} size={44} />
      <TeamDetails team={team} cricket={false} alignEnd={alignEnd} />
    </span>
  );
}

/** A side's name, with its innings under it on cricket fixtures. */
function TeamDetails({
  team,
  score,
  cricket,
  alignEnd = false,
}: {
  team: SportTeam;
  score?: number | string;
  cricket: boolean;
  alignEnd?: boolean;
}) {
  const innings =
    cricket && score != null && String(score) !== ""
      ? splitCricketScore(String(score))
      : null;
  return (
    <span className={`${styles.summaryTeam} ${alignEnd ? styles.summaryTeamEnd : ""}`}>
      <span className={styles.teamName}>{team.name}</span>
      {innings ? (
        <>
          <span className={styles.teamInnings}>{innings.score}</span>
          {innings.qualifier ? (
            <span className={styles.teamQualifier}>{innings.qualifier}</span>
          ) : null}
        </>
      ) : null}
    </span>
  );
}

/** The line above the teams: the minute, the result, or the kick-off time. */
function statusText(match: SportMatch): string {
  if (match.status === "live") {
    return match.liveMinute == null ? "LIVE" : `LIVE ${match.liveMinute}'`;
  }
  if (match.status === "postponed") return match.statusLabel ?? "POSTPONED";
  if (match.status === "finished") {
    // A result the API names, such as "ABANDONED", says more than "FT".
    if (match.statusLabel && match.statusLabel !== "RESULT") return match.statusLabel;
    return match.finish ? `FT · ${match.finish}` : "FT";
  }
  return formatKickoffTime(match.kickoff);
}

/** Time left before a scheduled match starts, once the page has a clock. */
export function useCountdown(match: SportMatch): string | null {
  const now = useNow();
  if (match.status !== "scheduled" || now === null) return null;
  const left = Date.parse(match.kickoff) - now;
  return Number.isFinite(left) ? countdownText(left) : null;
}

/** When it starts, in India time, and a countdown until it does. */
function Kickoff({ match }: { match: SportMatch }) {
  const countdown = useCountdown(match);
  return (
    <div className="mt-3.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
      <p className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wide text-foreground">
        <CalendarIcon size={15} className="shrink-0 text-muted" />
        <time dateTime={match.kickoff}>
          {formatMatchDate(match.kickoff)}
          <span className="px-1.5 text-muted">·</span>
          {formatKickoffTime(match.kickoff)} IST
        </time>
      </p>
      {countdown ? (
        <span className="border border-gold/45 bg-gold/8 px-2 py-0.5 font-display text-2xs font-black tracking-wide text-gold">
          {countdown}
        </span>
      ) : null}
    </div>
  );
}

const pad = (value: number) => String(value).padStart(2, "0");

/** Days and hours, then hours and minutes, then minutes and seconds. */
function countdownText(ms: number): string {
  if (ms <= 0) return "STARTING NOW";
  const seconds = Math.floor(ms / 1000);
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `STARTS IN ${days}D ${pad(hours)}H`;
  if (hours > 0) return `STARTS IN ${hours}H ${pad(minutes)}M`;
  return `STARTS IN ${minutes}M ${pad(seconds % 60)}S`;
}

/** The Oz staked across the match's markets. */
function Volume({ match }: { match: SportMatch }) {
  if (!match.volumeOz) return null;
  return (
    <p className="mx-auto mt-3.5 flex w-fit items-center gap-2 border border-line bg-foreground/4 px-3.5 py-2 font-display text-2xs font-black tracking-wide text-muted">
      <Image src={IMAGES.icons.ozCoins} alt="" width={16} height={16} className="shrink-0" />
      <span className="ds-tabular text-sm text-foreground">{formatOzCompact(match.volumeOz)}</span>
      OZ TRADED
    </p>
  );
}

function splitCricketScore(value: string): {
  score: string;
  qualifier: string;
} {
  const index = value.indexOf("(");
  return index < 0
    ? { score: value.trim(), qualifier: "" }
    : {
        score: value.slice(0, index).trim(),
        qualifier: value
          .slice(index)
          .trim()
          .replace(/^\(|\)$/g, ""),
      };
}

function GrandPrixSummary({ match }: { match: SportMatch }) {
  return (
    <section
      className={styles.summary}
      style={{ paddingTop: 12 }}
      aria-label="Race summary"
    >
      <div className={styles.summaryBracket} style={{ paddingTop: 12 }}>
        <span
          className={styles.summaryStatus}
          style={{ color: statusColor(match), fontSize: 14 }}
        >
          {match.statusLabel ??
            (match.status === "scheduled"
              ? "UPCOMING"
              : match.status === "live"
                ? "LIVE"
                : "FT")}
        </span>
        <div className="mt-2.5 line-clamp-2 text-center font-display text-xl font-bold leading-tight">
          {match.home.name.toUpperCase()}
        </div>
        <div className={styles.summarySplit} aria-hidden>
          <span style={{ background: "var(--ds-color-accent-cyan)" }} />
          <span
            style={{ background: "var(--ds-color-danger)", opacity: 0.92 }}
          />
        </div>
      </div>
    </section>
  );
}

function statusColor(match: SportMatch): string {
  if (match.status === "live") return "var(--ds-color-danger)";
  if (match.status === "finished" || match.status === "postponed") {
    return "var(--ds-color-text-muted)";
  }
  return "var(--ds-color-accent-gold)";
}
