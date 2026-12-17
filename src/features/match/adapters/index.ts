import { isSport, type Sport } from "@/config/sports";
import type {
  FootballSummary,
  Matches,
  MatchStats,
  MotorSportMatches,
  Team,
} from "@/core";
import { formatStatus } from "@/utils";

import type {
  MatchDetailScoreboard,
  MatchDetailStat,
  MatchMomentum,
  MatchShot,
  MatchStatGroup,
  MatchStatus,
  SportMatch,
  SportTeam,
} from "../types";
import { basketballTeamId, toBasketballScoreboard } from "./basketball";
import { cricketTeamId, toCricketScoreboard } from "./cricket";
import { toRaceReport } from "./race";
import {
  EMPTY_LINEUP,
  emptyScoreboard,
  present,
  side,
  type Side,
} from "./shared";

/**
 * Turns what the public API sends into what the match page draws.
 *
 * Two responses feed one page. The match stats carry the score, the events and
 * the line-ups, but no colours; the match itself carries each team's
 * colours and the competition's short name. Either can be missing, and every
 * field of the stats can be null, so nothing here assumes a value is present.
 */

/** Crest colours for a side whose fixture, and so whose own colours, is unknown. */
const FALLBACK_COLORS = { home: "#5cdfff", away: "#c27aff" } as const;

/* -------------------------------------------------------------------------
 * The fixture
 * ---------------------------------------------------------------------- */

/** What a day's list holds: a team fixture, or a race. */
export type Fixture = Matches | MotorSportMatches;

export function isRace(fixture: Fixture): fixture is MotorSportMatches {
  return !("teamA" in fixture);
}

const fixtureStatuses: Record<string, MatchStatus> = {
  upcoming: "scheduled",
  live: "live",
  ongoing: "live",
};

/** Whether a start time is still ahead of now. An unreadable time is not. */
function isAhead(startTime: string | null | undefined): boolean {
  const start = startTime ? Date.parse(startTime) : NaN;
  return Number.isFinite(start) && start > Date.now();
}

function teamFromFixture(team: Team, fallback: string): SportTeam {
  const name = team.displayName || team.name;
  return {
    id: team._id,
    name,
    shortName: team.abbreviation || name.slice(0, 3).toUpperCase(),
    color: team.primaryColor || fallback,
    secondaryColor: team.secondaryColor || undefined,
    badgeTextColor: team.textColor || undefined,
    secondaryTextColor: team.secondaryTextColor || undefined,
  };
}

/** Whether two spellings name one club: "Real Madrid" and "Real Madrid CF". */
function sameClub(a: string | null | undefined, b: string | undefined) {
  if (!a || !b) return false;
  const [x, y] = [a.trim().toLowerCase(), b.trim().toLowerCase()];
  return x === y || x.includes(y) || y.includes(x);
}

/* -------------------------------------------------------------------------
 * The match header
 * ---------------------------------------------------------------------- */

/** What a sport's stats say about one side of the match. */
type SideFacts = {
  /** The id the report's own rows name this side by. */
  id?: string;
  name?: string;
  shortName?: string;
  score?: number | string;
};

/** What a sport's stats say about the match itself. */
type StatsFacts = {
  status: MatchStatus;
  kickoff?: string;
  league?: string;
  liveMinute?: number;
  home: SideFacts;
  away: SideFacts;
};

/** A state the stats provider words in its own way, read as one of three. */
function statusFrom(
  completed: boolean | null | undefined,
  ...words: (string | null | undefined)[]
): MatchStatus {
  if (completed) return "finished";
  const text = words.filter(Boolean).join(" ").toLowerCase();
  return /sched|not started|\bpre\b|postponed/.test(text)
    ? "scheduled"
    : "live";
}

function factsOf(stats: MatchStats): StatsFacts | null {
  switch (stats.gameType) {
    case "football": {
      const summary = stats.matchSummary;
      const details = summary.matchDetails;
      const teams = present(summary.teams);
      const facts = (which: Side): SideFacts => {
        const lineup = teams.find((entry) => entry.homeAway === which);
        const scored = details?.score?.[which];
        return {
          // The line-up's id, so a player's `teamId` finds their team.
          id: lineup?.id ?? undefined,
          name: lineup?.name ?? scored?.team ?? undefined,
          shortName: lineup?.abbreviation ?? scored?.abbreviation ?? undefined,
          score: scored?.score ?? undefined,
        };
      };
      return {
        status: statusFrom(details?.completed, details?.status),
        kickoff: details?.kickoff ?? undefined,
        league: details?.league ?? undefined,
        liveMinute:
          present(summary.momentum?.series).at(-1)?.minute ?? undefined,
        home: facts("home"),
        away: facts("away"),
      };
    }
    case "cricket": {
      const summary = stats.matchSummary;
      const details = summary.matchDetails;
      const facts = (which: Side): SideFacts => {
        const scored = details?.score?.[which];
        return {
          id: cricketTeamId(summary, which),
          name: scored?.team ?? undefined,
          shortName: scored?.abbreviation ?? undefined,
          // An innings reads "161/5 (18/20 ov, target 156)", not a number.
          score: scored?.score ?? undefined,
        };
      };
      return {
        status: statusFrom(details?.completed, details?.state, details?.status),
        kickoff: details?.start ?? undefined,
        league: details?.leagueAbbreviation ?? details?.league ?? undefined,
        home: facts("home"),
        away: facts("away"),
      };
    }
    case "basketball": {
      const summary = stats.matchSummary;
      const details = summary.matchDetails;
      const facts = (which: Side): SideFacts => {
        const scored = details?.score?.[which];
        return {
          id: basketballTeamId(summary, which),
          name: scored?.team ?? undefined,
          shortName: scored?.abbreviation ?? undefined,
          score: scored?.score ?? undefined,
        };
      };
      return {
        status: statusFrom(details?.completed, details?.status),
        kickoff: details?.tipoff ?? undefined,
        league: details?.leagueAbbreviation ?? details?.league ?? undefined,
        home: facts("home"),
        away: facts("away"),
      };
    }
    default:
      return null;
  }
}

/** "Final Score - After Extra Time" reads AET, a shoot-out PENS. */
function finishOf(status: unknown): SportMatch["finish"] {
  if (typeof status !== "string") return undefined;
  if (/penalt|pens/i.test(status)) return "PENS";
  if (/extra time|\baet\b/i.test(status)) return "AET";
  return undefined;
}

/**
 * The match as the header and the facts panel read it. The stats win on the
 * score and the state, because they are the fresher of the two; the fixture
 * supplies the colours. Null when neither names both sides.
 */
export function toMatch(
  id: string,
  stats: MatchStats | null | undefined,
  fixture: Matches | undefined,
): SportMatch | null {
  const facts = stats ? factsOf(stats) : null;

  // The fixture lists its teams as A and B. Which of them is at home is read
  // off the stats when they name one, and is otherwise taken to be A.
  const aIsAway =
    fixture !== undefined &&
    sameClub(facts?.home.name, fixture.teamB?.name) &&
    !sameClub(facts?.home.name, fixture.teamA?.name);
  const fixtureHome = aIsAway ? fixture?.teamB : fixture?.teamA;
  const fixtureAway = aIsAway ? fixture?.teamA : fixture?.teamB;

  const team = (
    which: Side,
    fromFixture: Team | undefined,
  ): SportTeam | null => {
    const told = facts?.[which];
    const base = fromFixture
      ? teamFromFixture(fromFixture, FALLBACK_COLORS[which])
      : null;
    const name = base?.name ?? told?.name;
    if (!name) return null;
    return {
      ...(base ?? { color: FALLBACK_COLORS[which] }),
      id: told?.id ?? base?.id ?? which,
      name,
      shortName:
        base?.shortName ?? told?.shortName ?? name.slice(0, 3).toUpperCase(),
    };
  };

  const home = team("home", fixtureHome);
  const away = team("away", fixtureAway);
  if (!home || !away) return null;

  const sportName = (stats?.gameType ?? fixture?.gameType)?.toLowerCase();
  const sport: Sport = isSport(sportName) ? sportName : "football";
  const kickoff = fixture?.matchStartTime ?? facts?.kickoff ?? "";
  // Postponed overrides everything; otherwise a match that has not started
  // is upcoming, whatever status it carries.
  const status: MatchStatus =
    String(fixture?.matchStatus).toLowerCase() === "postponed"
      ? "postponed"
      : isAhead(kickoff)
        ? "scheduled"
        : (facts?.status ??
          fixtureStatuses[String(fixture?.matchStatus).toLowerCase()] ??
          "finished");
  const noScore = status === "scheduled" || status === "postponed";

  return {
    id,
    sport,
    leagueLabel: fixture?.tournament || facts?.league || "MATCH",
    home,
    away,
    status,
    statusLabel: fixture?.matchStatus ? formatStatus(fixture.matchStatus) : undefined,
    kickoff,
    // Before the start the feed already reports 0 - 0; that is not a score yet.
    homeScore: noScore ? undefined : facts?.home.score,
    awayScore: noScore ? undefined : facts?.away.score,
    liveMinute: status === "live" ? facts?.liveMinute : undefined,
    volumeOz: fixture?.totalVolume,
    finish: status === "finished" ? finishOf(fixture?.matchEvent?.status) : undefined,
    promo:
      status === "scheduled" && fixture?.quizIds.length ? fixture.tag : undefined,
  };
}

const raceStatuses: Record<string, MatchStatus> = {
  upcoming: "scheduled",
  ongoing: "live",
  finished: "finished",
};

/**
 * A race as the header reads it. A race has no sides, so its name stands in
 * for both, and the header for a race draws only the name.
 */
export function toRaceMatch(
  id: string,
  stats: MatchStats | null | undefined,
  race: MotorSportMatches,
): SportMatch {
  const summary = stats?.gameType === "racing" ? stats.matchSummary : undefined;
  const name: SportTeam = {
    id,
    name: summary?.name ?? race.name,
    shortName: race.tournament,
    color: "var(--ds-color-accent-racing)",
  };
  const kickoff = race.raceStartTime ?? summary?.startDate ?? "";
  const reported: MatchStatus = summary
    ? statusFrom(summary.completed, summary.status)
    : (raceStatuses[String(race.matchStatus).toLowerCase()] ?? "finished");
  return {
    id,
    sport: "racing",
    leagueLabel: race.tournament || "RACE",
    home: name,
    away: name,
    status: isAhead(kickoff) ? "scheduled" : reported,
    statusLabel: formatStatus(race.matchStatus),
    kickoff,
  };
}

/* -------------------------------------------------------------------------
 * The STATS tab
 * ---------------------------------------------------------------------- */

/**
 * A match's stats as its sport's report reads them. Undefined when there is
 * nothing a report could draw: no stats, or a race with no finishing order.
 */
export function toScoreboard(
  id: string,
  stats: MatchStats | null | undefined,
): MatchDetailScoreboard | undefined {
  if (!stats?.matchSummary) return undefined;
  switch (stats.gameType) {
    case "football":
      return toFootballScoreboard(stats.matchSummary);
    case "cricket":
      return toCricketScoreboard(stats.matchSummary);
    case "basketball":
      return toBasketballScoreboard(stats.matchSummary);
    case "racing": {
      const race = toRaceReport(id, stats.matchSummary);
      return race ? { ...emptyScoreboard(), race } : undefined;
    }
    default:
      return undefined;
  }
}

/** Where a shot crossed the goal, as far as its description says. */
function placement(text: string): MatchShot["goalPlacement"] {
  if (/blocked/i.test(text)) return null;
  const horizontal = /left/i.test(text) ? 24 : /right/i.test(text) ? 76 : 50;
  const vertical = /top|high/i.test(text)
    ? 24
    : /bottom|low/i.test(text)
      ? 76
      : 50;
  const label = [
    /top/i.test(text) ? "TOP" : /bottom/i.test(text) ? "BOTTOM" : "CENTRE",
    /left/i.test(text) ? "LEFT" : /right/i.test(text) ? "RIGHT" : "CENTRE",
  ].join(" ");
  return { x: horizontal, y: vertical, label };
}

function outcome(kind: string, goal: boolean | null): MatchShot["outcome"] {
  if (goal || kind === "goal" || kind.includes("scored")) return "goal";
  if (kind.includes("blocked")) return "blocked";
  if (kind.includes("on-target")) return "saved";
  return "missed";
}

function timelineType(kind: string | null, card: string | null) {
  if (kind === "goal" || kind?.includes("scored")) return "goal" as const;
  if (kind === "red-card" || card === "red") return "red" as const;
  if (kind === "substitution") return "substitution" as const;
  return "yellow" as const;
}

/** Only these timeline kinds are match events; delays and restarts are not. */
function isFootballEvent(kind: string | null, marker: boolean | null): boolean {
  return Boolean(
    marker ||
      kind?.includes("goal") ||
      kind?.includes("scored") ||
      kind?.includes("card") ||
      kind === "substitution",
  );
}

/** How the report names and groups each football figure, by the API's stat name. */
const FOOTBALL_STATS: Record<string, { label: string; group: string }> = {
  possessionPct: { label: "Possession", group: "Possession & passing" },
  accuratePasses: { label: "Accurate passes", group: "Possession & passing" },
  totalShots: { label: "Total shots", group: "Shots" },
  shotsOnTarget: { label: "Shots on target", group: "Shots" },
  wonCorners: { label: "Corners", group: "Set pieces & discipline" },
  foulsCommitted: { label: "Fouls", group: "Set pieces & discipline" },
  yellowCards: { label: "Yellow cards", group: "Set pieces & discipline" },
};
const OTHER_STATS = "Other stats";

/** "ON GOAL" reads as "On goal". */
const sentenceCase = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();

/** The figures in the order the API sends them, and the same figures grouped. */
function footballStats(summary: FootballSummary): {
  stats: MatchDetailStat[];
  statGroups: MatchStatGroup[];
} {
  const groups = new Map<string, MatchDetailStat[]>(
    [...new Set(Object.values(FOOTBALL_STATS).map((stat) => stat.group))]
      .concat(OTHER_STATS)
      .map((title) => [title, []]),
  );
  const stats = present(summary.topStats)
    .filter((stat) => stat.available && stat.home && stat.away)
    .map((stat) => {
      const known = FOOTBALL_STATS[stat.name ?? ""];
      const row = {
        label: known?.label ?? sentenceCase(stat.label ?? stat.name ?? ""),
        home: stat.home?.display ?? "—",
        away: stat.away?.display ?? "—",
        homeValue: stat.home?.share ?? 0,
        awayValue: stat.away?.share ?? 0,
      };
      groups.get(known?.group ?? OTHER_STATS)?.push(row);
      return row;
    });
  const statGroups = [...groups]
    .filter(([, rows]) => rows.length)
    .map(([title, rows]) => ({ title, stats: rows }));
  return { stats, statGroups };
}

/** "Emirates Stadium, London"; the city is left off when the ground already names it. */
function venueLine(venue?: string | null, city?: string | null): string {
  if (!venue) return city ?? "";
  return city && !venue.includes(city) ? `${venue}, ${city}` : venue;
}

/** "45'+3'" is the 48th minute. */
function minuteNumber(minute: string | null | undefined): number {
  const [base, extra] = (minute ?? "").split("+").map((part) => parseInt(part, 10));
  return (Number.isFinite(base) ? base : 0) + (Number.isFinite(extra) ? extra : 0);
}

/** Each minute's pressure, with the goals and red cards over the minute they came in. */
function footballMomentum(summary: FootballSummary): MatchMomentum | undefined {
  const series = present(summary.momentum?.series);
  if (!series.length) return undefined;
  const last = series.length - 1;
  const clamp = (index: number) => Math.min(last, Math.max(0, index));
  // Without a half-time minute the second half starts after the 45th.
  const halftime = summary.momentum?.halftimeMinute;
  const halfMinute = typeof halftime === "number" ? halftime : 45;
  const halfIndex = series.findIndex((entry) => (entry.minute ?? 0) > halfMinute);

  const goals = present(summary.momentum?.goals).map((goal) => ({
    index: clamp(goal.axis ?? goal.minute ?? 0),
    side: side(goal.side) ?? ("home" as const),
    kind: "goal" as const,
    minute: goal.clock ?? `${goal.minute ?? 0}'`,
    label: `Goal · ${goal.player ?? goal.team ?? ""}`.trim(),
  }));
  const reds = present(summary.timeline)
    .filter((entry) => entry.kind === "red-card" || entry.card === "red")
    .map((entry) => ({
      index: clamp(minuteNumber(entry.minute)),
      side: side(entry.side) ?? ("home" as const),
      kind: "red" as const,
      minute: entry.minute ?? "",
      label: `Red card · ${entry.player ?? entry.team ?? ""}`.trim(),
    }));

  return {
    values: series.map((entry) => Math.max(-100, Math.min(100, entry.value ?? 0))),
    labels: series.map((entry) => `${entry.minute ?? 0}'`),
    halfIndex: halfIndex < 0 ? series.length : halfIndex,
    events: [...goals, ...reds],
  };
}

/** A name the API sends either as text or inside an object. */
function nameOf(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "object" && value !== null) {
    const { name, displayName, shortName } = value as Record<string, unknown>;
    return nameOf(name) ?? nameOf(displayName) ?? nameOf(shortName);
  }
  return undefined;
}

/** A football match's stats as the STATS tab reads them. */
function toFootballScoreboard(summary: FootballSummary): MatchDetailScoreboard {
  const details = summary.matchDetails;
  const commentary = present(summary.commentary);
  const textByPlay = new Map(
    commentary.map((entry) => [entry.playId, entry.text ?? ""]),
  );

  const located = summary.shotMap?.available
    ? present(summary.shotMap.shots)
    : [];
  const shots: MatchShot[] = located
    .filter((shot) => shot.x != null && shot.y != null)
    .map((shot, index) => {
      const text = textByPlay.get(shot.playId) ?? "";
      return {
        id: shot.playId ?? String(index),
        minute: shot.minute ?? 0,
        period: shot.period === 2 ? 2 : 1,
        side: side(shot.side) ?? "home",
        player: shot.player ?? "Unknown player",
        x: Number(shot.x),
        y: Number(shot.y),
        outcome: outcome(shot.kind ?? "", shot.goal),
        detail: text,
        goalPlacement: placement(text),
      };
    });

  const lineups = (["home", "away"] as const).map((which) => {
    const source = present(summary.teams).find(
      (team) => team.homeAway === which,
    );
    if (!source) return EMPTY_LINEUP;
    const players = present(source.players);
    const entry = (player: (typeof players)[number]) => ({
      name: player.name ?? player.shortName ?? "Unknown player",
      shortName: player.shortName ?? undefined,
      number: Number(player.jersey) || 0,
      role: player.positionName ?? player.position ?? "",
    });
    return {
      formation: source.formation ?? "",
      confirmed: Boolean(source.lineupsConfirmed),
      players: players
        .filter((player) => player.starter)
        .map((player) => ({
          ...entry(player),
          captain: false,
          formationPlace: Number(player.formationPlace) || undefined,
        })),
      substitutes: players
        .filter((player) => !player.starter)
        .map((player) => entry(player)),
    };
  });

  return {
    intel: {
      competition: details?.league ?? "",
      season: details?.season ?? "",
      venue: venueLine(details?.location?.venue, details?.location?.city),
      attendance: details?.attendance
        ? details.attendance.toLocaleString("en-IN")
        : undefined,
      facts: [],
    },
    ...footballStats(summary),
    timeline: present(summary.timeline)
      .filter(
        (entry) =>
          entry.kind !== "start-2nd-half" &&
          isFootballEvent(entry.kind, entry.marker),
      )
      .map((entry) => {
        const playerOut = nameOf(entry.playerOut);
        const assist = nameOf(entry.assist);
        const secondary =
          entry.kind === "substitution" && playerOut ? playerOut : assist;
        return {
          minute: entry.minute ?? "",
          side: side(entry.side),
          type: timelineType(entry.kind, entry.card),
          player:
            entry.player ??
            nameOf(entry.playerIn) ??
            entry.team ??
            entry.label ??
            "Match event",
          secondary,
          marker: entry.marker ?? undefined,
          label: entry.label ?? undefined,
          scoreDisplay: entry.score?.display ?? undefined,
          description: entry.text ?? undefined,
        };
      }),
    commentary: commentary.map((entry, index) => ({
      minute: entry.minute || "—",
      text: entry.text ?? "",
      sequence: entry.sequence ?? index,
      kind: entry.kind ?? undefined,
      side: side(entry.side),
      teamName: entry.team ?? undefined,
      players: present(entry.players).length
        ? present(entry.players)
        : undefined,
    })),
    momentum: footballMomentum(summary),
    shots,
    scoreRows: [],
    homeLineup: lineups[0],
    awayLineup: lineups[1],
    players: present(summary.teams).flatMap((source) =>
      present(source.players).map((player, index) => ({
        id: player.id ?? `${source.id}-${index}`,
        name: player.name ?? player.shortName ?? "Unknown player",
        shortName: player.shortName ?? undefined,
        teamId: source.id ?? source.homeAway ?? "",
        role: player.positionName ?? player.position ?? "",
        number: player.jersey ?? undefined,
        // The API sends no per-player figures or touch positions yet.
        stats: [],
        heatmap: [],
      })),
    ),
  };
}
