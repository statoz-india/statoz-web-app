"use client";

import { useState, type CSSProperties } from "react";

import { FootballIcon, SwapHorizIcon } from "@/lib/icons";
import type {
  MatchDetailScoreboard,
  MatchDetailTimelineEvent,
  SportMatch,
} from "@/features/match/types";

import styles from "../../css/match-report.module.css";
import { FootballMomentumChart, reportColors } from "./football-momentum-chart";
import { MatchInfoStrip, OverviewCard as Card, ReportHeading, TopStats } from "./report-overview";

/**
 * The football overview, in a match centre's order: where and when, how the
 * pressure ran beside the figures that matter, then the events. A card with
 * nothing to show leaves the page.
 */

type Side = "home" | "away";
type Colors = { home: string; away: string };
type Score = { home: number; away: number };

/** "45'+5'" reads as "45+5′". */
const eventMinute = (minute: string) => minute.replace(/'\+/, "+").replace(/'$/, "′");

export function FootballOverview({
  match,
  scoreboard,
  onAllStats,
}: {
  match: SportMatch;
  scoreboard: MatchDetailScoreboard;
  onAllStats: () => void;
}) {
  const colors = reportColors(match);
  const top = scoreboard.stats.slice(0, 4);
  const { momentum } = scoreboard;

  return (
    <div className={styles.stack}>
      <MatchInfoStrip match={match} scoreboard={scoreboard} />
      {momentum ? (
        <Card full={!top.length}>
          <FootballMomentumChart match={match} momentum={momentum} compact />
        </Card>
      ) : null}
      {top.length ? (
        <Card full={!momentum}>
          <TopStats match={match} rows={top} colors={colors} onAllStats={onAllStats} />
        </Card>
      ) : null}
      <Card full>
        <FootballEvents match={match} events={scoreboard.timeline} colors={colors} />
      </Card>
    </div>
  );
}

/* ---- Events --------------------------------------------------------------- */

type EventItem =
  | { kind: "divider"; key: string; label: string }
  | { kind: "event"; key: string; event: MatchDetailTimelineEvent; score?: Score };

/** "0 - 1" as a score, or null when it isn't one. */
function parseScore(display: string | undefined): Score | null {
  const match = display?.match(/^(\d+)\s*-\s*(\d+)$/);
  return match ? { home: Number(match[1]), away: Number(match[2]) } : null;
}

/** Goals carry the running score; half and full time become dividers with the score then. */
function footballEventItems(events: MatchDetailTimelineEvent[]): EventItem[] {
  let score: Score = { home: 0, away: 0 };
  const items: EventItem[] = [];
  events.forEach((event, index) => {
    const key = `${index}-${event.minute}-${event.player}`;
    const name = event.label ?? event.player;
    if (event.marker) {
      if (/half/i.test(name)) items.push({ kind: "divider", key, label: `HT ${score.home}-${score.away}` });
      else if (/full/i.test(name)) items.push({ kind: "divider", key, label: `FT ${score.home}-${score.away}` });
      return;
    }
    if (event.type === "goal" && event.side) {
      score = parseScore(event.scoreDisplay) ?? { ...score, [event.side]: score[event.side] + 1 };
      items.push({ kind: "event", key, event, score });
      return;
    }
    items.push({ kind: "event", key, event });
  });
  return items;
}

function FootballEvents({
  match,
  events,
  colors,
}: {
  match: SportMatch;
  events: MatchDetailTimelineEvent[];
  colors: Colors;
}) {
  const items = footballEventItems(events);
  const count = items.filter((item) => item.kind === "event").length;
  return (
    <>
      <ReportHeading label="EVENTS" />
      {count ? (
        <ol className={styles.events}>
          {items.map((item) =>
            item.kind === "divider" ? (
              <li key={item.key} className={styles.eventDivider}>
                <span>{item.label}</span>
              </li>
            ) : (
              <EventRow
                key={item.key}
                match={match}
                event={item.event}
                score={item.score}
                colors={colors}
              />
            ),
          )}
        </ol>
      ) : (
        <p className={styles.note}>
          No goals, cards or substitutions {match.status === "live" ? "yet" : "were recorded"}.
        </p>
      )}
    </>
  );
}

/** A goal's kind, unless it was a plain goal, and its assist. */
function goalDetail(event: MatchDetailTimelineEvent): string | undefined {
  if (event.type !== "goal") return undefined;
  const parts = [
    event.label && !/^goal$/i.test(event.label) ? event.label : undefined,
    event.secondary ? `assist ${event.secondary}` : undefined,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}

function EventRow({
  match,
  event,
  score,
  colors,
}: {
  match: SportMatch;
  event: MatchDetailTimelineEvent;
  score?: Score;
  colors: Colors;
}) {
  const [open, setOpen] = useState(false);
  const side: Side = event.side ?? "home";
  const color = colors[side];
  const detail = goalDetail(event);
  const body = (
    <span className={styles.eventBody} data-side={side}>
      <EventIcon event={event} />
      <span className={styles.eventCopy}>
        {event.type === "substitution" ? (
          <>
            <strong data-in>{event.player}</strong>
            {event.secondary ? <small data-out>{event.secondary}</small> : null}
          </>
        ) : (
          <>
            <strong>
              {event.player}
              {score ? (
                <span className={styles.eventScore}>
                  {" ("}
                  <em style={side === "home" ? { color } : undefined}>{score.home}</em>
                  {" - "}
                  <em style={side === "away" ? { color } : undefined}>{score.away}</em>
                  {")"}
                </span>
              ) : null}
            </strong>
            {detail ? <small>{detail}</small> : null}
          </>
        )}
      </span>
    </span>
  );
  const cells = (
    <>
      <span className={styles.eventHalf}>{side === "home" ? body : null}</span>
      <span
        className={styles.eventMinute}
        data-goal={event.type === "goal" || undefined}
        style={{ "--event-color": color } as CSSProperties}
      >
        {eventMinute(event.minute)}
      </span>
      <span className={styles.eventHalf}>{side === "away" ? body : null}</span>
    </>
  );
  const team = match[side].name;
  return (
    <li className={styles.event} data-side={side}>
      {event.description ? (
        <button
          type="button"
          className={styles.eventMain}
          aria-expanded={open}
          aria-label={`${eventMinute(event.minute)} ${eventName(event)}, ${team}: ${event.player}${event.secondary && event.type === "substitution" ? ` for ${event.secondary}` : ""}`}
          onClick={() => setOpen((current) => !current)}
        >
          {cells}
        </button>
      ) : (
        <div className={styles.eventMain}>{cells}</div>
      )}
      {open && event.description ? (
        <p className={styles.eventReport}>{event.description}</p>
      ) : null}
    </li>
  );
}

const eventName = (event: MatchDetailTimelineEvent) =>
  event.type === "goal"
    ? "goal"
    : event.type === "substitution"
      ? "substitution"
      : event.type === "red"
        ? "red card"
        : "yellow card";

function EventIcon({ event }: { event: MatchDetailTimelineEvent }) {
  if (event.type === "goal") {
    return (
      <span className={styles.eventIcon} data-kind="goal">
        <FootballIcon size={14} aria-hidden="true" />
      </span>
    );
  }
  if (event.type === "substitution") {
    return (
      <span className={styles.eventIcon} data-kind="sub">
        <SwapHorizIcon size={15} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className={styles.eventIcon} data-kind={event.type} aria-hidden="true">
      <i />
    </span>
  );
}
