import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";

import { ArrowRightIcon, QuizIcon } from "@/lib/icons";
import { accentVar, feedbackVar } from "@/styles";
import { formatInt, matchHref } from "@/utils";

import { chartColor, outcomeCode, type Market, type Outcome, type Ticket } from "../adapters";
import styles from "../css/pickDetail.module.css";

const TICKET_TONE: Record<Ticket["status"], string> = {
  PENDING: accentVar("cyan"),
  WON: feedbackVar("success"),
  LOST: feedbackVar("danger"),
};

/** Outcome, chance and, while trading, Buy. */
const COLUMNS = {
  trading:
    "grid-cols-[minmax(0,1fr)_--spacing(14.5)_--spacing(17)] min-[30rem]:grid-cols-[minmax(0,1fr)_--spacing(22)_--spacing(22)]",
  closed: "grid-cols-[minmax(0,1fr)_--spacing(14.5)] min-[30rem]:grid-cols-[minmax(0,1fr)_--spacing(22)]",
};
const ROW = "grid items-center gap-2 px-4 min-[30rem]:gap-4 min-[30rem]:px-6";

/** The outcomes table: each with its chance, and Buy while the market trades. */
export function Outcomes({
  market,
  selected,
  held,
  trading,
  onSelect,
  onBuy,
}: {
  market: Market;
  selected: Outcome;
  /** Keys of the outcomes the player has backed. */
  held: Set<string>;
  trading: boolean;
  onSelect: (key: string) => void;
  onBuy: (outcome: Outcome) => void;
}) {
  const columns = trading ? COLUMNS.trading : COLUMNS.closed;
  return (
    <section aria-labelledby="market-outcomes-title" className="min-w-0 border border-line bg-surface">
      <div className="px-4 py-5 min-[30rem]:p-6">
        <h2 id="market-outcomes-title" className="text-question leading-tight font-semibold">
          Outcomes
        </h2>
      </div>
      <div aria-hidden className={`${ROW} ${columns} pb-3 text-compact text-muted`}>
        <span>Outcome</span>
        <span>Chance</span>
      </div>
      {market.outcomes.map((outcome) => {
        const on = outcome.key === selected.key;
        return (
          <div
            key={outcome.key}
            data-selected={on || undefined}
            className={`${ROW} ${columns} border-t border-line-subtle py-4 data-selected:bg-[color-mix(in_srgb,var(--tone)_5%,transparent)] data-selected:shadow-[inset_2px_0_var(--tone)]`}
            style={{ "--tone": chartColor(market, outcome.key) } as CSSProperties}
          >
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onSelect(outcome.key)}
              className="flex min-h-11 min-w-0 items-center gap-2 text-left min-[30rem]:gap-3"
            >
              <OutcomeMark outcome={outcome} />
              <strong className="flex min-w-0 flex-wrap items-center gap-1.5 text-md font-medium wrap-anywhere min-[30rem]:text-question">
                {outcome.label}
                {held.has(outcome.key) ? (
                  <small className="text-compact font-normal text-cyan">Held</small>
                ) : null}
              </strong>
            </button>
            <div className="ds-tabular grid gap-1.5">
              <b className="text-xl leading-none font-medium text-(--tone) min-[30rem]:text-title">
                {outcome.percent}
                <small className="text-question">%</small>
              </b>
              <span aria-hidden className="h-0.75 bg-surface-elevated">
                <i className="block h-full bg-(--tone)" style={{ width: `${outcome.percent}%` }} />
              </span>
            </div>
            {trading ? (
              <button
                type="button"
                aria-label={`Buy ${outcome.label} at ${outcome.percent} Oz per share`}
                onClick={() => onBuy(outcome)}
                className={`${styles.cut} ${styles.buy} inline-flex min-h-11 items-center justify-center gap-2 px-2 py-2 text-md font-semibold text-cyan min-[30rem]:px-3`}
              >
                Buy
                <ArrowRightIcon size={14} aria-hidden />
              </button>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

/** The team's crest, or a code plate edged in the team's colour. */
function OutcomeMark({ outcome }: { outcome: Outcome }) {
  if (outcome.logo) {
    return (
      <Image
        src={outcome.logo}
        alt=""
        width={36}
        height={36}
        unoptimized
        className="size-9 shrink-0 object-contain"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="grid h-9 w-8 shrink-0 place-items-center border border-l-3 border-line bg-background text-2xs font-bold text-subtle min-[30rem]:size-10 min-[30rem]:text-compact"
      style={{ borderLeftColor: outcome.color }}
    >
      {outcomeCode(outcome.label)}
    </span>
  );
}

/** Your positions: one per bet, newest first. */
export function Positions({ tickets }: { tickets: Ticket[] }) {
  return (
    <section
      aria-labelledby="market-positions-title"
      className="grid min-w-0 border border-line bg-surface"
    >
      <h2
        id="market-positions-title"
        className="px-6 py-5 text-question leading-tight font-semibold"
      >
        Your positions
      </h2>
      {tickets.length ? (
        tickets.map((ticket) => <TicketRow key={ticket.id} ticket={ticket} />)
      ) : (
        <p className="px-6 pb-5 text-md text-muted">You have no picks in this market.</p>
      )}
    </section>
  );
}

function TicketRow({ ticket }: { ticket: Ticket }) {
  const tone = TICKET_TONE[ticket.status];
  const final = ticket.status !== "PENDING";
  const payout = ticket.status === "LOST" ? 0 : ticket.shares * 100;
  return (
    <article className="border-t border-line-subtle px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="text-question font-medium wrap-anywhere">{ticket.label}</strong>
        <span className="text-compact" style={{ color: tone }}>
          {ticket.status}
        </span>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-2">
        <Metric label="Stake" value={`${formatInt(ticket.stake)} Oz`} />
        <Metric label="Shares" value={formatInt(ticket.shares)} />
        <Metric label={final ? "Payout" : "Max payout"} value={`${formatInt(payout)} Oz`} />
      </dl>
      {final ? (
        <p className="mt-3 text-sm" style={{ color: tone }}>
          {ticket.status === "WON"
            ? `+${formatInt(payout - ticket.stake)} Oz profit`
            : `${formatInt(ticket.stake)} Oz spent`}
        </p>
      ) : null}
    </article>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-compact text-muted">{label}</dt>
      <dd className="ds-tabular mt-1 text-md wrap-anywhere">{value}</dd>
    </div>
  );
}

/** To the fixture's prediction quiz, when the market has one. */
export function QuizLink({ market }: { market: Market }) {
  if (!market.matchId) return null;
  return (
    <Link
      href={matchHref(market.matchId, market.gameType)}
      className="group flex min-h-13 items-center gap-3 p-1 text-muted"
    >
      <QuizIcon size={18} aria-hidden />
      <span className="flex-1 text-md text-subtle group-hover:text-cyan">Prediction Quiz</span>
      <ArrowRightIcon size={18} aria-hidden />
    </Link>
  );
}
