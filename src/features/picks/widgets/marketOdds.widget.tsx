"use client";

import { useState, type CSSProperties } from "react";

import { FilterChips } from "@/lib/components/filter-chips";
import { InteractiveLineChart } from "@/lib/components/interactive-line-chart";

import {
  chartColor,
  chartOutcomes,
  latestDelta,
  marketTimestamp,
  rangeSeries,
  type Market,
  type OddsPoint,
  type Outcome,
  type Range,
} from "../adapters";
import styles from "../css/pickDetail.module.css";

const RANGES: Record<string, Range> = { All: "all", Week: "week", Day: "day" };

/**
 * Market probability: the selected outcome's price, then how it and the two
 * highest-priced others moved, one step per bet, on a fixed 0–100% scale.
 * Dragging or the arrow keys read the prices at any bet.
 */
export function MarketOdds({
  market,
  selected,
  opening,
  history,
  onSelect,
}: {
  market: Market;
  selected: Outcome;
  opening: OddsPoint;
  history: OddsPoint[];
  onSelect: (key: string) => void;
}) {
  const [range, setRange] = useState("All");
  const [scrub, setScrub] = useState<{ key: string; index: number } | null>(null);
  const [now] = useState(() => Date.now());

  const current = Object.fromEntries(market.outcomes.map((o) => [o.key, o.percent]));
  const { points } = rangeSeries(opening, history, RANGES[range], now, current);
  const last = points.length - 1;
  const series = chartOutcomes(market, selected).map((o) => ({
    id: o.key,
    label: o.label,
    color: chartColor(market, o.key),
    values: points.map((p) => Math.round(p.odds[o.key] ?? 0)),
  }));
  // A scrub belongs to the outcome it was made on.
  const at = scrub?.key === selected.key ? Math.min(scrub.index, last) : null;
  const delta = latestDelta(opening, history, selected.key);
  const ticks = [...new Set([0, Math.floor(last / 2), last])];

  return (
    <section aria-labelledby="market-chart-title" className={`${styles.chart} min-w-0`}>
      <h2 id="market-chart-title" className="text-question leading-tight font-semibold">
        Market probability
      </h2>

      <div className="mt-6 mb-4 flex items-end justify-between gap-2 min-[30rem]:gap-3">
        <div>
          <span className="text-md text-subtle">{selected.label}</span>
          <div
            className="ds-tabular mt-2 text-hero leading-[1.1] font-semibold tracking-tight min-[30rem]:text-(length:--ds-text-reward)"
            style={{ color: chartColor(market, selected.key) }}
          >
            {selected.percent}
            <span className="text-3xl">%</span>
          </div>
        </div>
        {delta ? (
          <div className="grid max-w-30 justify-items-end gap-1 pb-2 text-right min-[30rem]:max-w-none">
            <b
              className="ds-tabular text-md font-medium"
              style={{ color: delta > 0 ? "var(--ds-color-success)" : "var(--ds-color-accent-orange)" }}
            >
              {delta > 0 ? "+" : ""}
              {delta} pp
            </b>
            <small className="text-compact text-muted">since previous update</small>
          </div>
        ) : null}
      </div>

      <div className="mb-3 -ml-4">
        <FilterChips
          options={Object.keys(RANGES)}
          selected={range}
          onSelect={(value) => {
            setRange(value);
            setScrub(null);
          }}
          label="Price history range"
        />
      </div>

      <div className="grid grid-cols-[--spacing(9)_minmax(0,1fr)] gap-1">
        <div
          aria-hidden
          className="ds-tabular flex flex-col justify-between py-2 text-compact text-muted"
        >
          <span>100%</span>
          <span>50%</span>
          <span>0%</span>
        </div>
        <InteractiveLineChart
          series={series}
          stepped
          scale={{ min: 0, max: 100 }}
          selectedIndex={at}
          onSelectedIndexChange={(index) => setScrub({ key: selected.key, index })}
          label={`${market.question} price history`}
          valueText={(_, index) =>
            `${marketTimestamp(points[index]?.at ?? now)}. ${series
              .map((line) => `${line.label} ${line.values[index]} percent`)
              .join(", ")}`
          }
          height="20rem"
          className={styles.plot}
        />
      </div>

      <div
        aria-hidden
        className="ds-tabular mt-3 ml-10 flex justify-between gap-2 text-compact text-muted"
      >
        {ticks.map((index, i) => (
          <span
            key={index}
            className={
              i === 1 && ticks.length === 3 ? "max-[30rem]:hidden" : i === ticks.length - 1 ? "text-right" : ""
            }
          >
            {marketTimestamp(points[index].at, true)}
          </span>
        ))}
      </div>

      <div role="group" aria-label="Chart outcomes" className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
        {series.map((line) => (
          <button
            key={line.id}
            type="button"
            aria-pressed={line.id === selected.key}
            onClick={() => onSelect(line.id)}
            className="inline-flex min-h-11 min-w-0 items-center gap-2 text-left text-sm text-muted aria-pressed:text-foreground"
            style={{ "--line-color": line.color } as CSSProperties}
          >
            <i aria-hidden className="h-0.75 w-3.5 shrink-0 bg-(--line-color)" />
            <span>{line.label}</span>
            {at !== null ? (
              <b className="ds-tabular font-semibold text-(--line-color)">{line.values[at]}%</b>
            ) : null}
          </button>
        ))}
      </div>
      {at !== null ? (
        <time
          dateTime={new Date(points[at].at).toISOString()}
          className="block text-compact text-muted"
        >
          {marketTimestamp(points[at].at)}
        </time>
      ) : null}
    </section>
  );
}
