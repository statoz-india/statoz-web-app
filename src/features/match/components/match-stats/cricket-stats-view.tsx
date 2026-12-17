"use client";

import { useRef, useState } from "react";

import { GridOnIcon, InsightsIcon, MicIcon, ShowChartIcon } from "@/lib/icons";
import type { MatchDetailScoreboard, SportMatch } from "@/features/match/types";

import { MatchTraceChart } from "../match-trace-chart";
import styles from "../../css/match-report.module.css";
import { FilterChips } from "@/lib/components/filter-chips";
import { InteractiveLineChart } from "@/lib/components/interactive-line-chart";
import { CricketOverview } from "./cricket-overview";
import { reportColors } from "./football-momentum-chart";
import { EmptyPanel } from "./match-stats-shell";
import { OverviewCard, ReportHeading, TeamStatGroups } from "./report-overview";

/**
 * The cricket report: OVERVIEW tells the match the way the football one does
 * (top stats, then each innings' best), TEAM STATS holds both sides' batting
 * and bowling with the run race and run rates, then the card and the
 * ball-by-ball feed.
 */

const tabs = ["OVERVIEW", "TEAM STATS", "SCORECARD", "MATCH FEED"];

export function CricketStatsView({
  match,
  scoreboard,
}: {
  match: SportMatch;
  scoreboard: MatchDetailScoreboard;
}) {
  const [tab, setTab] = useState(tabs[0]);
  const scroll = useRef<HTMLDivElement>(null);

  const selectTab = (next: string) => {
    setTab(next);
    scroll.current?.scrollTo({ top: 0 });
  };

  return (
    <div className={styles.statsView} data-report="cricket">
      <FilterChips
        options={tabs}
        selected={tab}
        onSelect={selectTab}
        label="Cricket report sections"
        className={styles.reportTabs}
      />
      <div
        ref={scroll}
        role="tabpanel"
        aria-label={tab}
        tabIndex={0}
        className={styles.statsScroll}
      >
        {tab === "OVERVIEW" ? (
          <CricketOverview
            match={match}
            scoreboard={scoreboard}
            onAllStats={() => selectTab("TEAM STATS")}
          />
        ) : null}
        {tab === "TEAM STATS" ? <TeamStats match={match} scoreboard={scoreboard} /> : null}
        {tab === "SCORECARD" ? <Scorecard match={match} scoreboard={scoreboard} /> : null}
        {tab === "MATCH FEED" ? <Feed match={match} scoreboard={scoreboard} /> : null}
      </div>
    </div>
  );
}

/**
 * The figures stay even when the charts can't be drawn: the race needs both
 * innings from their first over, the run rate only the balls there are.
 */
function TeamStats({
  match,
  scoreboard,
}: {
  match: SportMatch;
  scoreboard: MatchDetailScoreboard;
}) {
  return (
    <div className={styles.stack}>
      {scoreboard.stats.length ? (
        <OverviewCard full>
          <ReportHeading label="TEAM STATS" />
          <TeamStatGroups match={match} scoreboard={scoreboard} />
        </OverviewCard>
      ) : null}
      {scoreboard.trace ? (
        <div className={styles.full}>
          <MatchTraceChart match={match} trace={scoreboard.trace} showInningsModes />
        </div>
      ) : null}
      {scoreboard.runRate?.length ? (
        <OverviewCard full>
          <CricketRunRateChart match={match} scoreboard={scoreboard} />
        </OverviewCard>
      ) : (
        <div className={styles.full}>
          <EmptyPanel
            icon={ShowChartIcon}
            title="Run-rate data unavailable"
            message="Legal-delivery progression was not published for this innings."
          />
        </div>
      )}
    </div>
  );
}

/**
 * The card behind the score: one innings at a time, who batted and what they
 * made, then who bowled at them. The phase comparison stays underneath, since
 * it is the only place the two innings are read against each other.
 */
function Scorecard({
  match,
  scoreboard,
}: {
  match: SportMatch;
  scoreboard: MatchDetailScoreboard;
}) {
  const innings = scoreboard.innings ?? [];
  const [selected, setSelected] = useState(0);

  if (innings.length === 0) {
    return (
      <EmptyPanel
        icon={GridOnIcon}
        title="Scorecard unavailable"
        message="Batting and bowling figures have not been published."
      />
    );
  }

  const card = innings[Math.min(selected, innings.length - 1)];
  const accent = reportColors(match)[card.side];
  const chipLabel = (team: string, index: number) => `${team} · Innings ${index + 1}`;
  const labels = innings.map((entry, index) => chipLabel(entry.team, index));

  return (
    <div className={styles.stack}>
      {innings.length > 1 ? (
        <FilterChips
          options={labels}
          selected={labels[selected]}
          onSelect={(label) => setSelected(Math.max(0, labels.indexOf(label)))}
          label="Scorecard innings"
          className={styles.full}
        />
      ) : null}

      <OverviewCard full>
        <div className={styles.inningsHead}>
          <span>
            <strong>{card.team} Innings</strong>
            <small>
              RR {card.runRate}
              {card.target == null ? "" : ` // TARGET ${card.target}`}
            </small>
          </span>
          <span className={styles.inningsScore}>
            <b style={{ color: accent }}>{card.score}</b>
            <small>{card.overs.toUpperCase()}</small>
          </span>
        </div>
      </OverviewCard>

      <OverviewCard full>
        <ReportHeading label="BATTING" />
        <div className={styles.tableScroll} role="region" aria-label="Batting scorecard" tabIndex={0}>
          <table className={styles.scoreTable}>
            <caption className="sr-only">{card.team} batting scorecard</caption>
            <thead>
              <tr>
                <th>BATTER</th>
                <th>R</th>
                <th>B</th>
                <th>4s</th>
                <th>6s</th>
                <th>SR</th>
              </tr>
            </thead>
            <tbody>
              {card.batting.map((line) => (
                <tr key={line.name}>
                  <td>
                    <strong style={line.dismissal ? undefined : { color: accent }}>
                      {line.name}
                    </strong>
                    <small>{line.dismissal ?? "not out"}</small>
                  </td>
                  <td>
                    <b>{line.runs}</b>
                  </td>
                  <td>{line.balls}</td>
                  <td>{line.fours}</td>
                  <td>{line.sixes}</td>
                  <td>{strikeRate(line.runs, line.balls)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </OverviewCard>

      <OverviewCard full>
        <ReportHeading label="BOWLING" />
        <div className={styles.tableScroll} role="region" aria-label="Bowling scorecard" tabIndex={0}>
          <table className={styles.scoreTable}>
            <caption className="sr-only">{card.team} bowling scorecard</caption>
            <thead>
              <tr>
                <th>BOWLER</th>
                <th>O</th>
                <th>M</th>
                <th>R</th>
                <th>W</th>
                <th>ECON</th>
              </tr>
            </thead>
            <tbody>
              {card.bowling.map((line) => (
                <tr key={line.name}>
                  <td>
                    <strong>{line.name}</strong>
                  </td>
                  <td>{line.overs}</td>
                  <td>{line.maidens}</td>
                  <td>{line.runs}</td>
                  <td>
                    <b>{line.wickets}</b>
                  </td>
                  <td>{economy(line.runs, line.overs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </OverviewCard>

      {scoreboard.scoreRows.length ? (
        <OverviewCard>
          <ReportHeading label="PHASES" />
          <ul className={styles.phases}>
            {scoreboard.scoreRows.map((row) => (
              <li key={row.label}>
                <b className="ds-tabular">{row.home}</b>
                <small>{row.label}</small>
                <b className="ds-tabular">{row.away}</b>
              </li>
            ))}
          </ul>
        </OverviewCard>
      ) : null}
    </div>
  );
}

/** Runs per hundred balls, the way a card prints it. */
function strikeRate(runs: number, balls: number): string {
  return balls === 0 ? "0.00" : ((runs / balls) * 100).toFixed(2);
}

/** Runs per over, from an overs figure written as `3.4`. */
function economy(runs: number, overs: string): string {
  const [whole, balls = "0"] = overs.split(".");
  const bowled = Number(whole) + Number(balls) / 6;
  return bowled === 0 ? "0.00" : (runs / bowled).toFixed(2);
}

function Feed({
  match,
  scoreboard,
}: {
  match: SportMatch;
  scoreboard: MatchDetailScoreboard;
}) {
  const [teamId, setTeamId] = useState(match.home.id);
  const allFeed = scoreboard.feed ?? [];
  const byTeam = allFeed.some((entry) => entry.teamId);
  const feed = byTeam ? allFeed.filter((entry) => entry.teamId === teamId) : allFeed;
  const team = teamId === match.home.id ? match.home : match.away;
  return (
    <div className={styles.stack}>
      {byTeam ? (
        <FilterChips
          options={[match.home.shortName, match.away.shortName]}
          selected={team.shortName}
          onSelect={(value) =>
            setTeamId(value === match.home.shortName ? match.home.id : match.away.id)
          }
          label="Batting innings"
          className={styles.full}
        />
      ) : null}
      {feed.length === 0 ? (
        <div className={styles.full}>
          <EmptyPanel
            icon={MicIcon}
            spark={InsightsIcon}
            title={`${team.shortName} commentary unavailable`}
            message="This committed package does not publish a commentary timeline for that innings."
          />
        </div>
      ) : (
        <OverviewCard full>
          <ReportHeading label="MATCH FEED" />
          <ol className={styles.feed}>
            {feed.map((event) => (
              <li key={`${event.marker}-${event.text}`} data-kind={event.kind}>
                <b className="ds-tabular">{event.marker}</b>
                <p>{event.text}</p>
              </li>
            ))}
          </ol>
        </OverviewCard>
      )}
    </div>
  );
}

function CricketRunRateChart({
  match,
  scoreboard,
}: {
  match: SportMatch;
  scoreboard: MatchDetailScoreboard;
}) {
  const runRate = scoreboard.runRate ?? [];
  // Only the innings there are balls for can be chosen.
  const [innings, setInnings] = useState<1 | 2>(runRate[0]?.innings ?? 1);
  const current = runRate.find((entry) => entry.innings === innings) ?? runRate[0];
  const inningsLabel = (number: 1 | 2) => (number === 1 ? "1ST INNINGS" : "2ND INNINGS");
  const [selected, setSelected] = useState<number | null>(null);
  if (!current) return null;
  const team = current.teamId === match.home.id ? match.home : match.away;
  const hasRequired = current.points.some((point) => point.required != null);
  return (
    <>
      <ReportHeading label="INNINGS RUN RATE" />
      <FilterChips
        options={runRate.map((entry) => inningsLabel(entry.innings))}
        selected={inningsLabel(current.innings)}
        onSelect={(value) => {
          setInnings(value === "2ND INNINGS" ? 2 : 1);
          setSelected(null);
        }}
        label="Run rate innings"
      />
      <InteractiveLineChart
        series={[
          {
            id: "actual",
            label: `${team.shortName} ACTUAL`,
            values: current.points.map((point) => point.actual),
            color: team.color,
          },
          ...(hasRequired
            ? [
                {
                  id: "required",
                  label: "REQUIRED",
                  values: current.points.map((point) => point.required ?? 0),
                  color: "var(--ds-color-accent-pink)",
                },
              ]
            : []),
        ]}
        markers={current.points.flatMap((point, index) => [
          ...(point.boundary
            ? [
                {
                  index,
                  value: point.actual,
                  label: `${point.boundary} at ${point.over.toFixed(1)} ov`,
                  color: "var(--ds-color-accent-gold)",
                },
              ]
            : []),
          ...(point.wicket
            ? [
                {
                  index,
                  value: point.actual,
                  label: `Wicket at ${point.over.toFixed(1)} ov`,
                  color: team.color,
                },
              ]
            : []),
        ])}
        selectedIndex={selected}
        onSelectedIndexChange={setSelected}
        label={`${current.innings === 1 ? "First" : "Second"} innings run rate`}
        valueText={(value, index) =>
          `${current.points[index]?.over.toFixed(1) ?? "0.0"} overs, ${team.shortName} ${value.toFixed(2)}${current.points[index]?.required == null ? "" : `, required ${current.points[index].required?.toFixed(2)}`}`
        }
        axisFormatter={(value) => `${value.toFixed(2)} RR`}
        height={260}
      />
    </>
  );
}
