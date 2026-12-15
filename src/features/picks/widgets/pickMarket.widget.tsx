"use client";

import { useCallback, useState, type CSSProperties, type ReactNode } from "react";

import { useCurrentUser } from "@/features/auth";
import { useNow } from "@/hooks/useNow";
import { Button } from "@/lib/components/button";
import { PickLocked, type LockedPick } from "@/lib/components/pick-sheet";

import {
  chartColor,
  isTrading,
  leaderOf,
  sharePrice,
  type Market,
  type Outcome,
  type Ticket,
} from "../adapters";
import { MarketHeader } from "./marketHeader.widget";
import { Outcomes, Positions, QuizLink } from "./outcomes.widget";
import { PickOrder } from "./pickOrder.widget";

/**
 * The market page: header, then the chart and outcomes beside a column with
 * the order form, your positions and the quiz link. Below 960px the column
 * drops under the outcomes and the form moves into a drawer.
 */
export function PickMarket({
  market,
  initialOutcome,
  tickets,
  chart,
  onOpen,
  onBuy,
}: {
  market: Market;
  /** Selected first; otherwise the newest ticket's outcome, then the leader. */
  initialOutcome: string | null;
  tickets: Ticket[];
  /** Market probability for the selected outcome, or its loading or error state. */
  chart: (selected: Outcome, onSelect: (key: string) => void) => ReactNode;
  /** The order form opened on `outcome`. */
  onOpen: (outcome: Outcome) => void;
  /** Places the bet; resolves to the error to show, or `null`. */
  onBuy: (outcome: Outcome, coins: number) => Promise<string | null>;
}) {
  const [picked, setPicked] = useState(initialOutcome);
  const [ordering, setOrdering] = useState(false);
  const [locked, setLocked] = useState<LockedPick | null>(null);
  const balance = useCurrentUser()?.coins ?? null;
  const trading = isTrading(market, useNow());
  const selected =
    market.outcomes.find((o) => o.key === picked) ??
    market.outcomes.find((o) => o.key === tickets[0]?.key) ??
    leaderOf(market.outcomes);
  const closeOrder = useCallback(() => setOrdering(false), []);

  const order = (outcome: Outcome) => {
    setPicked(outcome.key);
    setOrdering(true);
    onOpen(outcome);
  };

  return (
    <div
      className="flex w-full flex-1 flex-col font-grotesk"
      style={{ "--selected-color": chartColor(market, selected.key) } as CSSProperties}
    >
      <div className="mx-auto w-full max-w-332 px-4 pt-6 pb-12 min-[30rem]:px-6 min-[60rem]:px-8">
        <MarketHeader market={market} trading={trading} />
        <div className="grid items-start gap-6 min-[60rem]:grid-cols-[minmax(0,1fr)_--spacing(90)]">
          <div className="grid min-w-0 gap-6">
            {chart(selected, setPicked)}
            <Outcomes
              market={market}
              selected={selected}
              held={new Set(tickets.map((t) => t.key))}
              trading={trading}
              onSelect={setPicked}
              onBuy={order}
            />
          </div>
          <aside
            aria-label="Your picks"
            className="grid min-w-0 gap-6 [scrollbar-color:var(--ds-color-border-default)_transparent] [scrollbar-width:thin] min-[60rem]:sticky min-[60rem]:top-22 min-[60rem]:max-h-[calc(100dvh-var(--spacing)*28)] min-[60rem]:overflow-y-auto min-[60rem]:border-l min-[60rem]:border-line-subtle min-[60rem]:ps-6"
          >
            {trading ? (
              <PickOrder
                key={selected.key}
                market={market}
                outcome={selected}
                balance={balance}
                trading={trading}
                open={ordering}
                onClose={closeOrder}
                onBuy={async (coins) => {
                  // The share price before this bet moves the odds.
                  const shares = Math.floor(coins / sharePrice(selected));
                  const failed = await onBuy(selected, coins);
                  if (!failed) {
                    setOrdering(false);
                    setLocked({ outcome: selected.label, stake: coins, shares });
                  }
                  return failed;
                }}
              />
            ) : null}
            <Positions tickets={tickets} />
            <QuizLink market={market} />
          </aside>
        </div>
      </div>

      {trading ? (
        <div className="sticky bottom-[calc(var(--platform-nav-height)+env(safe-area-inset-bottom))] z-20 mt-auto flex items-center justify-between gap-4 border-t border-line-subtle bg-background px-4 py-2 min-[30rem]:px-6 md:bottom-0 min-[60rem]:hidden">
          <strong className="truncate text-question font-semibold">{selected.label}</strong>
          <Button variant="tonal" size="lg" className="max-w-2/3 shrink-0" onClick={() => order(selected)}>
            Make your pick
          </Button>
        </div>
      ) : null}
      {locked ? <PickLocked pick={locked} onDone={() => setLocked(null)} /> : null}
    </div>
  );
}
