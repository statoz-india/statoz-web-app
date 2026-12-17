"use client";

import { useRef, useState } from "react";

import { BoltIcon, ShowChartIcon } from "@/lib/icons";
import { FilterChips } from "@/lib/components/filter-chips";
import type { MatchDetailScoreboard, SportMatch } from "@/features/match/types";

import styles from "../../css/match-report.module.css";
import { FootballMomentumChart } from "./football-momentum-chart";
import { FootballOverview } from "./football-overview";
import { FootballShotMap } from "./football-shot-map";
import { CommentaryView } from "./match-report-parts";
import { MatchPitchView } from "./match-pitch-view";
import { EmptyPanel } from "./match-stats-shell";
import { OverviewCard, ReportHeading, TeamStatGroups } from "./report-overview";

/**
 * The football report.
 *
 * OVERVIEW tells the match the way a match centre does (momentum and top
 * stats, then the events), TEAM STATS holds every figure with the full
 * momentum chart and shot map, LINEUPS the pitch, and COMMENTARY the
 * play-by-play.
 */

const tabs = ["OVERVIEW", "TEAM STATS", "LINEUPS", "COMMENTARY"];

export function FootballStatsView({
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
    <div className={styles.statsView} data-report="football">
      <FilterChips
        options={tabs}
        selected={tab}
        onSelect={selectTab}
        label="Football report sections"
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
          <FootballOverview
            match={match}
            scoreboard={scoreboard}
            onAllStats={() => selectTab("TEAM STATS")}
          />
        ) : null}
        {tab === "TEAM STATS" ? <TeamStats match={match} scoreboard={scoreboard} /> : null}
        {tab === "LINEUPS" ? <MatchPitchView match={match} scoreboard={scoreboard} /> : null}
        {tab === "COMMENTARY" ? (
          <CommentaryView match={match} commentary={scoreboard.commentary} />
        ) : null}
      </div>
    </div>
  );
}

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
      {scoreboard.momentum ? (
        <>
          <div className={styles.full}>
            <FootballMomentumChart match={match} momentum={scoreboard.momentum} />
          </div>
          <div className={styles.full}>
            <FootballShotMap match={match} shots={scoreboard.shots ?? []} />
          </div>
        </>
      ) : (
        <div className={styles.full}>
          <EmptyPanel
            icon={ShowChartIcon}
            spark={BoltIcon}
            title="Pressure feed offline"
            message="Momentum will map the match once enough live actions arrive."
          />
        </div>
      )}
    </div>
  );
}
