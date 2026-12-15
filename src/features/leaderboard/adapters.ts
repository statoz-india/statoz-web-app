import type { Sport } from "@/config/sports";
import type { LeaderboardEntry, TournamentLeaderboardEntry } from "@/core";
import { isGooglePhoto } from "@/utils";

/** One player as the board widget draws them, whichever board they're on. */
export type BoardRow = {
  _id: string;
  rank: number;
  name: string;
  xp: number;
  avatarUrl?: string;
};

export const sportRow = (entry: LeaderboardEntry): BoardRow => ({
  _id: entry._id,
  rank: entry.rank,
  name: entry.userName,
  xp: entry.sportXP,
});

export const tournamentRow = (entry: TournamentLeaderboardEntry): BoardRow => ({
  _id: entry._id,
  rank: entry.rank,
  name: entry.userName || "Player",
  xp: entry.tournamentXP,
  // A Google photo counts as none, so the default avatar shows instead.
  avatarUrl:
    entry.avatarUrl && !isGooglePhoto(entry.avatarUrl) ? entry.avatarUrl : undefined,
});

/** The open board: a sport's, or one of its tournaments' (`code` as the API names it). */
export type BoardChoice = {
  sport: Sport;
  tournament: { code: string; name: string } | null;
};

/** Title for the sport-wide board in the list and the board header. */
export const OVERALL = "Overall";

/** The short mark for a tournament in the list: its code, or the name's initials when the code is long. */
export function tournamentMark(code: string, name: string): string {
  if (code.length <= 4) return code.toUpperCase();
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join("");
  return (initials || code).slice(0, 4).toUpperCase();
}

/** Rows whose name contains the search, ignoring case. */
export function searchRows(rows: BoardRow[], query: string): BoardRow[] {
  const needle = query.trim().toLocaleLowerCase();
  return rows.filter((row) => row.name.toLocaleLowerCase().includes(needle));
}
