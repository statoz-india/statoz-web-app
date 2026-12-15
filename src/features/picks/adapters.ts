import type { Pick } from "@/core";
import type { Market, Outcome } from "@/lib/components/pick-sheet";
import { accentVar, type AccentName } from "@/styles";

// The market's view and pricing are shared with the cards' quick pick.
export {
  isTrading,
  leaderOf,
  marketOf,
  multiplier,
  sharePrice,
  type Market,
  type Outcome,
  type Tag,
} from "@/lib/components/pick-sheet";

/** One of the player's bets, as the tickets read it. */
export type Bet = {
  /** The bet's own `_id`. */
  id: string;
  /** The outcome's `key`. */
  key: string;
  /** The outcome's name as the bet carries it, if it does. */
  label?: string;
  coins: number;
  /** The outcome's price (%) when the bet was placed. */
  price: number;
  /** `PENDING` / `ONGOING` until settled, then `PAID` or `LOST`. */
  payout: string;
};

export type Ticket = {
  id: string;
  /** The outcome's `key`. */
  key: string;
  label: string;
  stake: number;
  shares: number;
  status: "PENDING" | "WON" | "LOST";
};

/**
 * One ticket per bet, as the API sends them (newest first), including bets
 * on outcomes the market doesn't list. A bet's shares are the whole shares
 * its stake bought at its price; the rest of an odd stake buys none.
 */
export function ticketsOf(outcomes: Outcome[], bets: Bet[]): Ticket[] {
  return bets.map((bet) => ({
    id: bet.id,
    key: bet.key,
    label: outcomes.find((o) => o.key === bet.key)?.label ?? bet.label ?? bet.key,
    stake: bet.coins,
    shares: Math.floor(bet.coins / Math.max(1, Math.round(bet.price))),
    status: bet.payout === "PAID" ? "WON" : bet.payout === "LOST" ? "LOST" : "PENDING",
  }));
}

/** The odds (%) by outcome `key` at one moment. */
export type OddsPoint = { at: number; odds: Record<string, number> };

/** Each pool's share of the seeds: the odds before the first bet, at creation. */
export function openingOdds(pick: Pick): OddsPoint {
  const pools: Record<string, number> =
    pick.type === "prediction"
      ? {
          A: pick.data.initialCoinsOnTeamA,
          B: pick.data.initialCoinsOnTeamB,
          D: pick.data.initialCoinsOnDraw,
        }
      : pick.type === "event"
        ? {
            Y: pick.data.initialCoinsOnYes,
            N: pick.data.initialCoinsOnNo,
            M: pick.data.initialCoinsOnMaybe ?? 0,
          }
        : Object.fromEntries(
            pick.data.choices.map((c) => [c.choiceId, c.initialCoinsOnChoice]),
          );
  const total = Object.values(pools).reduce((sum, coins) => sum + coins, 0);
  return {
    at: Date.parse(pick.data.createdAt),
    odds: Object.fromEntries(
      Object.entries(pools).map(([key, coins]) => [key, total ? (coins / total) * 100 : 0]),
    ),
  };
}

export type Range = "all" | "week" | "day";

const RANGE_MS: Record<Range, number> = {
  all: Infinity,
  week: 7 * 24 * 60 * 60 * 1000,
  day: 24 * 60 * 60 * 1000,
};

/**
 * The points a range draws, and how many bets it holds. A range starts at
 * the odds in effect when it begins (the opening odds for ALL); one with no
 * bets is a flat line at the current odds.
 */
export function rangeSeries(
  opening: OddsPoint,
  history: OddsPoint[],
  range: Range,
  now: number,
  current: Record<string, number>,
): { points: OddsPoint[]; bets: number } {
  const start = now - RANGE_MS[range];
  const inRange = history.filter((p) => p.at >= start);
  if (!inRange.length) {
    const flat = { at: now, odds: current };
    return { points: [flat, flat], bets: 0 };
  }
  const before = [opening, ...history].filter((p) => p.at < start).at(-1);
  return { points: [before ?? opening, ...inRange], bets: inRange.length };
}

/** Chart and row colours go by the outcome's place, so they never swap when prices move. */
const CHART_TONES: AccentName[] = ["cyan", "violet", "gold", "lime", "pink", "orange", "blue"];

export function chartColor(market: Market, key: string): string {
  const index = Math.max(0, market.outcomes.findIndex((o) => o.key === key));
  return accentVar(CHART_TONES[index % CHART_TONES.length]);
}

/** The selected outcome first, then the two highest-priced others. */
export function chartOutcomes(market: Market, selected: Outcome): Outcome[] {
  const others = market.outcomes
    .filter((o) => o.key !== selected.key)
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 2);
  return [selected, ...others];
}

/** `26 Aug 2026, 09:30 IST`, or `26 Aug, 09:30` when compact. Takes an ISO string or ms. */
export function marketTimestamp(when: string | number, compact = false): string {
  const at = typeof when === "number" ? when : Date.parse(when);
  if (!Number.isFinite(at)) return "Not available";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    ...(compact ? {} : { year: "numeric" as const, timeZoneName: "short" as const }),
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(at));
}

/** The short mark an outcome without a crest carries: initials, or its first three letters. */
export function outcomeCode(label: string): string {
  const words = label.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return words.slice(0, 3).map((w) => w[0]).join("").toUpperCase();
  return (words[0] ?? label).slice(0, 3).toUpperCase();
}

/** How far the last bet moved this outcome, in whole points; `null` before the first bet. */
export function latestDelta(opening: OddsPoint, history: OddsPoint[], key: string): number | null {
  const [before, last] = [opening, ...history].slice(-2);
  if (!last || !before || before === last) return null;
  return Math.round((last.odds[key] ?? 0) - (before.odds[key] ?? 0));
}

/** What a stake buys at an outcome's price, and why it can't be placed, if it can't. */
export function quoteOrder(price: number, stake: number, balance: number, trading: boolean) {
  const shares = Math.floor(stake / price);
  const payout = shares * 100;
  const error = !trading
    ? "This market is closed for new picks."
    : balance < price
      ? "Not enough Oz for one share."
      : stake > balance
        ? "Your stake exceeds your available balance."
        : stake <= 0 || stake % price !== 0
          ? `Enter a positive multiple of ${price} Oz (one share).`
          : null;
  return {
    shares,
    payout,
    profit: shares > 0 ? payout - stake : 0,
    maxStake: Math.floor(balance / price) * price,
    error,
  };
}
