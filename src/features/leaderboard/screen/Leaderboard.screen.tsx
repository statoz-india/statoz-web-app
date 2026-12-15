"use client";

import { useId, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";

import { isSport, sportModuleFor, type Sport } from "@/config/sports";
import { useAuthSession, useCurrentUser } from "@/features/auth";
import { track } from "@/lib/analytics";
import { InputField } from "@/lib/components/input-fields";
import {
  ChevronRightIcon,
  CloseIcon,
  PersonSearchIcon,
  SearchIcon,
  SignalOffIcon,
  TrophyIcon,
} from "@/lib/icons";
import { NoDataState } from "@/lib/ui/no-data-state";
import { accentVar } from "@/styles";

import {
  OVERALL,
  searchRows,
  sportRow,
  tournamentRow,
  type BoardChoice,
  type BoardRow,
} from "../adapters";
import { BoardPicker, type PickerGroup } from "../components/boardPicker";
import { SportGlyph } from "../components/boardParts";
import { PodiumStage } from "../components/podiumStage";
import { Standings, YourStanding } from "../components/standings";
import styles from "../css/board.module.css";
import {
  useLeaderboardSports,
  useLeaderboardTournaments,
  useSportLeaderboard,
  useTournamentLeaderboard,
} from "../data/getLeaderboard.data";

/**
 * The leaderboard: a page title with player search, every board in the left
 * rail (each sport's overall board, then its tournaments), and the open board
 * with its podium and standings. Below desktop width the rail folds into a
 * drawer behind the board's title, and your own rank docks at the bottom.
 */
export function LeaderboardScreen() {
  const sports = useLeaderboardSports();
  // Only sports this app knows how to show, in the API's order.
  const list = (sports.data ?? [])
    .map((sport) => sport.sportsType.toLowerCase())
    .filter(isSport);
  const [first] = list;

  if (sports.data && first !== undefined) return <Workspace sports={list} first={first} />;
  return (
    <div className="mx-auto flex w-full max-w-352 flex-col px-2 py-3 sm:px-4 lg:px-5 xl:px-16">
      {!sports.data ? (
        sports.status === "error" ? (
          <NoDataState
            icon={SignalOffIcon}
            title="Couldn't load the sports"
            message="Check your connection and try again."
            action={<RetryButton onClick={sports.reload} />}
          />
        ) : (
          <Skeleton label="Loading sports" />
        )
      ) : (
        <NoDataState icon={TrophyIcon} title="No leaderboards yet" message="Check back soon." />
      )}
    </div>
  );
}

function Workspace({ sports, first }: { sports: Sport[]; first: Sport }) {
  const { status } = useAuthSession();
  const signedIn = status === "authenticated";
  const user = useCurrentUser();
  const [picked, setPicked] = useState<BoardChoice | null>(null);
  const [search, setSearch] = useState("");
  const drawer = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const drawerTitleId = useId();

  const tournaments = useLeaderboardTournaments(sports, signedIn);
  const groups: PickerGroup[] = sports.map((sport, index) => ({
    sport,
    tournaments: (tournaments.resources[index]?.data?.tournaments ?? []).map((t) => ({
      code: t.tournament,
      name: t.tournamentName,
    })),
  }));

  // A sport the list no longer sends, or a tournament after signing out, falls back.
  const choice: BoardChoice =
    picked && sports.includes(picked.sport) && (picked.tournament === null || signedIn)
      ? picked
      : { sport: first, tournament: null };

  const sportBoard = useSportLeaderboard(choice.tournament ? null : choice.sport);
  const tournamentBoard = useTournamentLeaderboard(choice.tournament?.code ?? null);
  const board = choice.tournament ? tournamentBoard : sportBoard;
  const rows: BoardRow[] | undefined = choice.tournament
    ? tournamentBoard.data?.leaderboard.map(tournamentRow)
    : sportBoard.data === undefined
      ? undefined
      : // `null` when the API has no board for the sport.
        (sportBoard.data?.leaderboard.map(sportRow) ?? []);

  const selfName = signedIn ? user?.userName : undefined;
  const self = selfName === undefined ? undefined : rows?.find((row) => row.name === selfName);
  const searching = search.trim().length > 0;
  const results = rows && searching ? searchRows(rows, search) : rows;
  const hasPodium = !searching && rows !== undefined && rows.length >= 3;
  const tableRows = (hasPodium && rows ? rows.slice(3) : results) ?? [];

  const accent = accentVar(sportModuleFor(choice.sport).accent);
  const eyebrow = sportModuleFor(choice.sport).label.toUpperCase();
  const title = choice.tournament?.name ?? OVERALL;
  const boardKey = `${choice.sport}-${choice.tournament?.code ?? ""}`;

  function select(next: BoardChoice) {
    if (next.sport !== choice.sport || next.tournament?.code !== choice.tournament?.code) {
      track("web_leaderboard_filter", {
        sport: next.sport,
        tournament: next.tournament?.code ?? "ALL",
      });
    }
    setPicked(next);
    drawer.current?.close();
  }

  /** Brings your row (or podium place) into view and flashes it. */
  function showMyRow() {
    if (searching) flushSync(() => setSearch(""));
    const row = document.querySelector<HTMLElement>("[data-leaderboard] [data-self]");
    if (!row) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
    row.removeAttribute("data-flash");
    void row.offsetWidth;
    row.setAttribute("data-flash", "");
    window.setTimeout(() => row.removeAttribute("data-flash"), 1300);
  }

  const picker = <BoardPicker groups={groups} choice={choice} onSelect={select} />;
  const standing = self ? <YourStanding entry={self} onShow={showMyRow} /> : null;

  return (
    <div
      className="flex min-w-0 flex-1 flex-col"
      style={{ "--leaderboard-accent": accent } as CSSProperties}
      data-leaderboard
    >
      <div className="mx-auto w-full max-w-352 min-w-0 px-2 pt-3 pb-6 sm:px-4 lg:px-5 lg:pt-4 xl:px-16 xl:pb-8">
        <header className="mb-3 flex min-h-11 items-center justify-between gap-4 lg:mb-4">
          <h1 className="font-display text-xl font-black lg:text-2xl">Leaderboard</h1>
          <PlayerSearch value={search} onChange={setSearch} />
        </header>

        <div className="grid items-start gap-4 lg:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)] xl:gap-5">
          <aside className="sticky top-20 hidden min-w-0 gap-3 lg:grid">
            {picker}
            {standing}
          </aside>

          <section className={styles.board} aria-labelledby={titleId}>
            <header
              className={`${styles.boardHeader} flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 pt-1.5 sm:px-4 xl:px-5 xl:pt-3`}
            >
              <div className="flex min-w-0 items-center gap-2 max-lg:sr-only xl:gap-3">
                <span className={`${styles.identityMark} size-11`}>
                  <SportGlyph sport={choice.sport} size={24} aria-hidden />
                </span>
                <div className="min-w-0">
                  <span className={styles.eyebrow}>{eyebrow}</span>
                  <h2 id={titleId} className={`${styles.boardTitle} uppercase`}>
                    {title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                className="flex min-h-11 min-w-0 items-center gap-2.5 text-left lg:hidden"
                onClick={() => drawer.current?.showModal()}
                aria-haspopup="dialog"
                aria-label={`Choose leaderboard. Showing ${eyebrow}, ${title}`}
              >
                <span className={`${styles.identityMark} size-9`}>
                  <SportGlyph sport={choice.sport} size={20} aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className={styles.eyebrow}>{eyebrow}</span>
                  <strong className="block font-display text-sm font-bold uppercase wrap-anywhere">
                    {title}
                  </strong>
                </span>
                <ChevronRightIcon size={18} aria-hidden className="shrink-0 text-(--leaderboard-accent)" />
              </button>
              <p className="basis-full pt-0.5 pb-2.5 text-2xs text-muted sm:text-xs">
                {rows === undefined ? "Loading players…" : `${rows.length} players`}
              </p>
            </header>

            <div key={boardKey} className="min-w-0">
              {rows === undefined ? (
                board.status === "error" ? (
                  <NoDataState
                    icon={SignalOffIcon}
                    title="Couldn't load the leaderboard"
                    message="Check your connection and try again."
                    action={<RetryButton onClick={board.reload} />}
                  />
                ) : (
                  <Skeleton label="Loading leaderboard" />
                )
              ) : rows.length === 0 ? (
                <NoDataState
                  icon={TrophyIcon}
                  title="No players yet"
                  message={
                    choice.tournament
                      ? `Play a ${choice.tournament.code} match quiz to get on the board.`
                      : `Make a ${choice.sport} prediction to get on the board.`
                  }
                  accent="var(--leaderboard-accent)"
                  className="min-h-56"
                />
              ) : searching && tableRows.length === 0 ? (
                <NoDataState
                  icon={PersonSearchIcon}
                  title="No player found"
                  message="Try another name or clear your search."
                  accent="var(--leaderboard-accent)"
                  className="min-h-56"
                />
              ) : (
                <>
                  {hasPodium && <PodiumStage entries={rows.slice(0, 3)} selfName={selfName} />}
                  {tableRows.length > 0 && <Standings entries={tableRows} selfName={selfName} />}
                </>
              )}
            </div>
          </section>
        </div>
      </div>

      {standing && (
        <div className="sticky bottom-[calc(var(--platform-nav-height)+env(safe-area-inset-bottom))] z-10 mt-auto border-t border-line bg-background/94 px-2 pt-2 pb-2.5 backdrop-blur-md sm:px-4 md:bottom-0 lg:hidden">
          {standing}
        </div>
      )}

      <dialog
        ref={drawer}
        className={styles.drawer}
        aria-labelledby={drawerTitleId}
        // A tap on the backdrop lands on the dialog itself.
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2">
          <h2 id={drawerTitleId} className="font-display text-sm font-black tracking-label">
            CHOOSE A LEADERBOARD
          </h2>
          <button
            type="button"
            aria-label="Close"
            className="grid size-11 place-items-center text-muted hover:text-foreground"
            onClick={() => drawer.current?.close()}
          >
            <CloseIcon size={20} />
          </button>
        </div>
        {picker}
      </dialog>
    </div>
  );
}

/** A search button that opens into a field; clearing it closes it again. */
function PlayerSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  if (!open && value === "") {
    return (
      <button
        type="button"
        aria-label="Search leaderboard players"
        className="grid size-11 shrink-0 place-items-center border border-line text-muted transition-colors hover:border-line-strong hover:text-cyan"
        onClick={() => setOpen(true)}
      >
        <SearchIcon size={20} />
      </button>
    );
  }
  return (
    <div className="flex w-[min(100%,20rem)] items-center gap-1">
      <InputField
        label="Search leaderboard players"
        hideLabel
        type="search"
        enterKeyHint="search"
        placeholder="Search players…"
        autoFocus
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 flex-1"
      />
      <button
        type="button"
        aria-label="Close search"
        className="grid size-11 shrink-0 place-items-center text-muted hover:text-foreground"
        onClick={() => {
          onChange("");
          setOpen(false);
        }}
      >
        <CloseIcon size={20} />
      </button>
    </div>
  );
}

function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-10 items-center bg-cyan/12 px-5 font-display text-xs font-bold tracking-wide text-cyan transition-colors duration-200 hover:bg-cyan/20"
    >
      TRY AGAIN
    </button>
  );
}

function Skeleton({ label }: { label: string }) {
  return <div role="status" aria-label={label} className="m-4 h-40 animate-pulse bg-surface-elevated/50" />;
}
