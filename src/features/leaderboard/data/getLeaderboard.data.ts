import {
  dataOrThrow,
  getLeaderboardTournaments,
  getSportsLeaderboard,
  getSportsTypes,
  getTournamentLeaderboard,
  type LeaderboardTournamentsResponse,
} from "@/core";
import { useResource, useResources } from "@/hooks/useResource";

/**
 * The sports a leaderboard can be opened for. The key is the trending feed's,
 * so the list loads once for both.
 */
export function useLeaderboardSports() {
  return useResource({
    key: "sports/sportsTypes",
    load: () => getSportsTypes().then((result) => dataOrThrow(result)),
  });
}

/**
 * One sport's leaderboard; nothing while `gameType` is `null`. The data is
 * `null` when the API has none for the sport.
 */
export function useSportLeaderboard(gameType: string | null) {
  return useResource(
    gameType === null
      ? null
      : {
          key: `leaderboard/sport/${gameType}`,
          load: async () =>
            getSportsLeaderboard(gameType).then((result) =>
              dataOrThrow(result, null),
            ),
        },
  );
}

/**
 * Every listed sport's tournaments, most players first, one resource per sport
 * in the same order. Nothing for a guest: tournament boards need an account.
 */
export function useLeaderboardTournaments(gameTypes: string[], signedIn: boolean) {
  return useResources<LeaderboardTournamentsResponse["data"]>(
    signedIn
      ? gameTypes.map((gameType) => ({
          key: `leaderboard/tournaments/${gameType}`,
          load: () =>
            getLeaderboardTournaments(gameType).then((result) => dataOrThrow(result)),
        }))
      : [],
  );
}

/** One tournament's top 100, by its code; nothing while `tournament` is `null`. */
export function useTournamentLeaderboard(tournament: string | null) {
  return useResource(
    tournament === null
      ? null
      : {
          key: `leaderboard/tournament/${tournament}`,
          load: () =>
            getTournamentLeaderboard(tournament).then((result) =>
              dataOrThrow(result),
            ),
        },
  );
}
