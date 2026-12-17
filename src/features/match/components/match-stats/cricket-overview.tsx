"use client";

import type {
  InningsLine,
  MatchDetailScoreboard,
  SportMatch,
} from "@/features/match/types";

import styles from "../../css/match-report.module.css";
import { reportColors } from "./football-momentum-chart";
import {
  MatchInfoStrip,
  OverviewCard,
  ReportHeading,
  TopStats,
  type Colors,
} from "./report-overview";

/**
 * The cricket overview: where, when and the toss, the figures that matter,
 * then each innings the way a scorecard summary reads it (top batters, top
 * bowlers, fall of wickets).
 */
export function CricketOverview({
  match,
  scoreboard,
  onAllStats,
}: {
  match: SportMatch;
  scoreboard: MatchDetailScoreboard;
  onAllStats?: () => void;
}) {
  const colors = reportColors(match);
  const top = scoreboard.statGroups?.[0]?.stats ?? scoreboard.stats.slice(0, 4);
  const innings = scoreboard.innings ?? [];

  return (
    <div className={styles.stack}>
      <MatchInfoStrip match={match} scoreboard={scoreboard} />
      {top.length ? (
        <OverviewCard full>
          <TopStats
            match={match}
            rows={top}
            colors={colors}
            onAllStats={onAllStats}
          />
        </OverviewCard>
      ) : null}
      {innings.map((line, index) => (
        <OverviewCard key={`${line.side}-${index}`} full={innings.length === 1}>
          <InningsCard
            match={match}
            line={line}
            number={index + 1}
            colors={colors}
          />
        </OverviewCard>
      ))}
    </div>
  );
}

/** One innings: its total, the three best knocks, the two best spells against it, and how the wickets fell. */
function InningsCard({
  match,
  line,
  number,
  colors,
}: {
  match: SportMatch;
  line: InningsLine;
  number: number;
  colors: Colors;
}) {
  const bowlingSide = line.side === "home" ? "away" : "home";
  const batters = line.batting
    .filter((batter) => batter.balls > 0 || batter.runs > 0)
    .sort((a, b) => b.runs - a.runs || a.balls - b.balls)
    .slice(0, 3);
  const bowlers = line.bowling
    .slice()
    .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)
    .slice(0, 2);
  const wickets = line.fallOfWickets ?? [];

  return (
    <>
      <ReportHeading label={`${number === 1 ? "1ST" : "2ND"} INNINGS`} />
      <header className={styles.inningsTop}>
        <b style={{ color: colors[line.side] }}>{line.team}</b>
        <strong className="ds-tabular">{line.score}</strong>
        <small>
          {line.overs} · RR {line.runRate}
          {line.target ? ` · Target ${line.target}` : ""}
        </small>
      </header>
      {batters.length ? (
        <div className={styles.inningsBlock}>
          <h4>Top batters</h4>
          <ul>
            {batters.map((batter) => (
              <li key={batter.name}>
                <span>
                  {batter.name}
                  {batter.dismissal ? "" : <abbr title="not out">*</abbr>}
                </span>
                <b className="ds-tabular">{batter.runs}</b>
                <small className="ds-tabular">
                  ({batter.balls}) · {batter.fours}×4 · {batter.sixes}×6
                </small>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {bowlers.length ? (
        <div className={styles.inningsBlock}>
          <h4>
            Top bowlers{" "}
            <small style={{ color: colors[bowlingSide] }}>
              {match[bowlingSide].shortName}
            </small>
          </h4>
          <ul>
            {bowlers.map((bowler) => (
              <li key={bowler.name}>
                <span>{bowler.name}</span>
                <b className="ds-tabular">
                  {bowler.wickets}-{bowler.runs}
                </b>
                <small className="ds-tabular">
                  {bowler.overs} ov
                  {bowler.maidens ? ` · ${bowler.maidens} M` : ""}
                </small>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {wickets.length ? (
        <div className={styles.inningsBlock}>
          <h4>Fall of wickets</h4>
          <ol className={styles.fallOfWickets}>
            {wickets.map((wicket) => (
              <li key={`${wicket.score}-${wicket.player}`}>
                <b className="ds-tabular">
                  {wicket.score}
                  {wicket.over ? <i>{wicket.over} ov</i> : null}
                </b>
                <small title={wicket.player}>{wicket.player}</small>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </>
  );
}
