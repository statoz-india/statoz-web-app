"use client";

import {
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";

import { FootballIcon } from "@/lib/icons";
import type { MatchMomentum, SportMatch } from "@/features/match/types";

import styles from "../../css/match-report.module.css";
import { EmptyPanel } from "./match-stats-shell";

/**
 * Football momentum: one band per minute, the home side's pressure rising
 * above the centre line and the away side's falling below it, goals and red
 * cards pinned over their minute, and half-time as a dotted seam. Hover, drag
 * or arrow along it to read any minute.
 */

const viewWidth = 1000;
const viewHeight = 200;
const middle = viewHeight / 2;
const amplitude = 92;
const halfGap = 14;
/** Below this either side is "even" rather than on top. */
const evenBand = 8;

/** Catmull-Rom through the samples, as cubic Béziers: smooth, and never past a sample. */
function curve(points: Array<[number, number]>): string {
  if (!points.length) return "";
  let d = `L ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const [x0, y0] = points[Math.max(0, i - 1)];
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const [x3, y3] = points[Math.min(points.length - 1, i + 2)];
    const c1y = Math.min(Math.max(y1 + (y2 - y0) / 6, Math.min(y1, y2)), Math.max(y1, y2));
    const c2y = Math.min(Math.max(y2 - (y3 - y1) / 6, Math.min(y1, y2)), Math.max(y1, y2));
    d += ` C ${(x1 + (x2 - x0) / 6).toFixed(1)} ${c1y.toFixed(1)}, ${(x2 - (x3 - x1) / 6).toFixed(1)} ${c2y.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }
  return d;
}

const hexRgb = (hex: string) =>
  /^#[0-9a-f]{6}$/i.test(hex)
    ? [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
    : undefined;

const channel = (value: number) =>
  value / 255 <= 0.03928 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
const luminance = ([r, g, b]: number[]) =>
  0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

/** A kit colour too dark to read on the data panel is lifted toward white until it clears 3:1. */
function readableOnDark(hex: string): string {
  const rgb = hexRgb(hex);
  if (!rgb) return hex;
  for (let mix = 0; mix <= 1; mix += 0.05) {
    const lifted = rgb.map((value) => Math.round(value + (255 - value) * mix));
    if ((luminance(lifted) + 0.05) / 0.058 >= 3) {
      return `#${lifted.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
    }
  }
  return "#ffffff";
}

/** Two team colours too close to tell apart leave the away side neutral. */
function distinct(home: string, away: string): string {
  const a = hexRgb(home);
  const b = hexRgb(away);
  if (!a || !b) return away;
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 90
    ? "var(--ds-color-text-muted)"
    : away;
}

/** Both sides' report colours: readable on the data panel, and never two of the same. */
export function reportColors(match: SportMatch): { home: string; away: string } {
  const home = readableOnDark(match.home.secondaryTextColor ?? match.home.color);
  const away = readableOnDark(match.away.secondaryTextColor ?? match.away.color);
  return { home, away: distinct(home, away) };
}

/** Dark text on a light fill, light text on a dark one. */
export function inkOn(fill: string): string {
  const rgb = hexRgb(fill);
  return rgb && luminance(rgb) > 0.179
    ? "var(--ds-color-text-inverse)"
    : "var(--ds-color-text-default)";
}

/** Arrow keys step a minute, Home and End jump to the ends. */
function indexForKey(key: string, index: number, count: number): number | null {
  const last = Math.max(0, count - 1);
  if (key === "Home") return 0;
  if (key === "End") return last;
  if (key === "ArrowRight" || key === "ArrowUp") return Math.min(last, index + 1);
  if (key === "ArrowLeft" || key === "ArrowDown") return Math.max(0, index - 1);
  return null;
}

/**
 * `compact` is the overview's version: the same chart and scrubbing, without
 * its own frame, for a card that already carries a heading.
 */
export function FootballMomentumChart({
  match,
  momentum,
  compact = false,
}: {
  match: SportMatch;
  momentum: MatchMomentum;
  compact?: boolean;
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [active, setActive] = useState<number | null>(null);
  const { values, labels, halfIndex, events } = momentum;
  const count = values.length;
  const { home: homeColor, away: awayColor } = reportColors(match);

  const live = match.status === "live";
  // A live match keeps room for the rest of regulation, so the chart fills in as it is played.
  const span = live ? Math.max(count, halfIndex + 45) : count;
  const unit = (viewWidth - halfGap) / Math.max(1, span - 1);
  const x = (index: number) => index * unit + (index >= halfIndex ? halfGap : 0);
  const y = (value: number) => middle - (value / 100) * amplitude;
  const seam =
    halfIndex > 0 && halfIndex < count ? (x(halfIndex - 1) + x(halfIndex)) / 2 : undefined;

  const areas = useMemo(() => {
    const halves = [
      [0, Math.min(halfIndex, count)],
      [halfIndex, count],
    ].filter(([start, end]) => end > start);
    return halves.map(([start, end]) => {
      const points = values
        .slice(start, end)
        .map((value, offset) => [x(start + offset), y(value)] as [number, number]);
      return `M ${x(start).toFixed(1)} ${middle} ${curve(points)} L ${x(end - 1).toFixed(1)} ${middle} Z`;
    });
    // x and y derive from values, halfIndex, count and span alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, halfIndex, count, span]);

  if (!count) {
    return (
      <EmptyPanel
        title="Momentum unavailable"
        message="No tracked actions have been published for this match."
      />
    );
  }

  const homeMinutes = values.filter((value) => value >= evenBand).length;
  const awayMinutes = values.filter((value) => value <= -evenBand).length;

  const indexAt = (clientX: number) => {
    const rect = canvas.current?.getBoundingClientRect();
    if (!rect) return null;
    const at = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width))) * viewWidth;
    const raw = seam !== undefined && at > seam ? (at - halfGap) / unit : at / unit;
    return Math.min(count - 1, Math.max(0, Math.round(raw)));
  };
  const scrub = (event: PointerEvent<HTMLDivElement>) => setActive(indexAt(event.clientX));

  const value = active === null ? 0 : values[active];
  const leader = value >= evenBand ? "home" : value <= -evenBand ? "away" : undefined;
  const minuteEvents =
    active === null ? [] : events.filter((event) => Math.abs(event.index - active) <= 1);
  const describe = (index: number) => {
    const v = values[index];
    const side =
      v >= evenBand
        ? `${match.home.shortName} on top`
        : v <= -evenBand
          ? `${match.away.shortName} on top`
          : "even";
    return `${labels[index]}: ${side}`;
  };
  const percent = (index: number) => `${(x(index) / viewWidth) * 100}%`;
  const showNow = live && count < span;

  // Markers a few minutes apart overlap on a phone, so each cluster fans out from its centre.
  const spread = new Map<MatchMomentum["events"][number], number>();
  for (const side of ["home", "away"] as const) {
    const sideEvents = events
      .filter((event) => event.side === side)
      .sort((a, b) => a.index - b.index);
    let cluster: typeof sideEvents = [];
    const flush = () =>
      cluster.forEach((event, at) => spread.set(event, at - (cluster.length - 1) / 2));
    for (const event of sideEvents) {
      const previous = cluster.at(-1);
      if (previous && event.index - previous.index > 6) {
        flush();
        cluster = [];
      }
      cluster.push(event);
    }
    flush();
  }

  return (
    <section
      className={styles.momentum}
      data-compact={compact || undefined}
      aria-label="Match momentum"
    >
      <header className={styles.momentumHead}>
        {compact ? <h3 className={styles.heading}>MOMENTUM</h3> : <b>MOMENTUM</b>}
        <span className={styles.momentumLegend}>
          <span>
            <i style={{ background: homeColor }} />
            {match.home.shortName}
          </span>
          <span>
            <i style={{ background: awayColor }} />
            {match.away.shortName}
          </span>
        </span>
      </header>

      <p className={styles.momentumReadout} aria-live="polite">
        {active === null ? (
          <>
            <span style={{ color: homeColor }}>
              {match.home.shortName} on top {homeMinutes}&prime;
            </span>
            <small>OF {count} MINUTES</small>
            <span style={{ color: awayColor }}>
              {match.away.shortName} on top {awayMinutes}&prime;
            </span>
          </>
        ) : (
          <>
            <b className="ds-tabular">{labels[active]}</b>
            <span
              style={
                leader ? { color: leader === "home" ? homeColor : awayColor } : undefined
              }
            >
              {leader ? `${match[leader].shortName} ON TOP` : "EVEN"}
            </span>
            <small>
              {minuteEvents.length
                ? minuteEvents.map((event) => event.label).join(" · ")
                : " "}
            </small>
          </>
        )}
      </p>

      <div
        ref={canvas}
        className={styles.momentumCanvas}
        role="slider"
        tabIndex={0}
        aria-label="Momentum by minute"
        aria-valuemin={0}
        aria-valuemax={count - 1}
        aria-valuenow={active ?? count - 1}
        aria-valuetext={describe(active ?? count - 1)}
        onPointerMove={scrub}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          scrub(event);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") setActive(null);
        }}
        onBlur={() => setActive(null)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setActive(null);
            return;
          }
          const next = indexForKey(event.key, active ?? count - 1, count);
          if (next === null) return;
          event.preventDefault();
          setActive(next);
        }}
      >
        <svg
          viewBox={`0 0 ${viewWidth} ${viewHeight}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={`${uid}-top`}>
              <rect x={0} y={0} width={viewWidth} height={middle} />
            </clipPath>
            <clipPath id={`${uid}-bottom`}>
              <rect x={0} y={middle} width={viewWidth} height={middle} />
            </clipPath>
            <linearGradient
              id={`${uid}-home`}
              gradientUnits="userSpaceOnUse"
              x1={0}
              y1={middle - amplitude}
              x2={0}
              y2={middle}
            >
              <stop offset="0" stopColor={homeColor} />
              <stop offset="1" stopColor={homeColor} stopOpacity={0.55} />
            </linearGradient>
            <linearGradient
              id={`${uid}-away`}
              gradientUnits="userSpaceOnUse"
              x1={0}
              y1={middle + amplitude}
              x2={0}
              y2={middle}
            >
              <stop offset="0" stopColor={awayColor} />
              <stop offset="1" stopColor={awayColor} stopOpacity={0.55} />
            </linearGradient>
          </defs>
          {areas.map((d, half) => (
            <g key={half}>
              <path d={d} fill={`url(#${uid}-home)`} clipPath={`url(#${uid}-top)`} />
              <path d={d} fill={`url(#${uid}-away)`} clipPath={`url(#${uid}-bottom)`} />
            </g>
          ))}
          <line
            x1={0}
            x2={viewWidth}
            y1={middle}
            y2={middle}
            className={styles.momentumMidline}
            vectorEffect="non-scaling-stroke"
          />
          {showNow ? (
            <line
              x1={x(count - 1)}
              x2={x(count - 1)}
              y1={4}
              y2={viewHeight - 4}
              className={styles.momentumNow}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
          {seam !== undefined ? (
            <line
              x1={seam}
              x2={seam}
              y1={4}
              y2={viewHeight - 4}
              className={styles.momentumSeam}
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
        </svg>

        {events.map((event) => (
          <span
            key={`${event.kind}-${event.index}-${event.label}`}
            className={styles.momentumEvent}
            data-side={event.side}
            data-kind={event.kind}
            style={
              {
                "--at": percent(event.index),
                "--spread": spread.get(event) ?? 0,
                "--event-color": event.side === "home" ? homeColor : awayColor,
              } as CSSProperties
            }
            title={`${event.minute} ${event.label}`}
          >
            {event.kind === "goal" ? (
              <FootballIcon size={13} aria-hidden="true" />
            ) : (
              <i aria-hidden="true" />
            )}
          </span>
        ))}

        {active !== null ? (
          <span
            className={styles.momentumGuide}
            style={{ left: percent(active) }}
            aria-hidden="true"
          />
        ) : null}
      </div>

      <footer className={styles.momentumAxis} aria-hidden="true">
        <span style={{ left: 0 }}>0&prime;</span>
        {seam !== undefined ? (
          <span style={{ left: `${(seam / viewWidth) * 100}%` }} data-centre>
            HT
          </span>
        ) : null}
        {showNow ? (
          <span style={{ left: percent(count - 1) }} data-centre data-now>
            {labels.at(-1)}
          </span>
        ) : null}
        <span style={{ right: 0 }}>FT</span>
      </footer>

      <ul className="sr-only">
        {events.map((event) => (
          <li key={`${event.kind}-${event.index}-${event.label}`}>
            {event.minute} {event.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
