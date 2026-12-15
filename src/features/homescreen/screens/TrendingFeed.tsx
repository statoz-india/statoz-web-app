"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import type {
  Future,
  Prediction,
  TrendingEvent,
  TrendingFixture,
  TrendingPrediction,
  TrendingQuiz as QuizItem,
  TrendingRace,
} from "@/core";
import {
  spendCoins,
  useAuthSession,
  useCurrentUser,
  useRequireAuth,
} from "@/features/auth";
import { track } from "@/lib/analytics";
import { QuickPick } from "@/lib/components/pick-sheet";
import { readableSegment, type PickType } from "@/utils";
import { TrendingEventWidget } from "@/features/events/widgets/trendingEvent.widget";
import { TrendingFutureWidget } from "@/features/futures/widgets/trendingFuture.widget";
import { TrendingMatchWidget } from "@/features/match/widgets/trendingMatch.widget";
import { TrendingRaceWidget } from "@/features/match/widgets/trendingRace.widget";
import { TrendingPredictionsWidget } from "@/features/predictions/widgets/trendingPredictions.widget";
import { TrendingQuiz } from "@/features/quizzes/widgets/trendingQuiz";

import { isSportHubSelection } from "../adapters";
import { BentoSkeleton, FeedError } from "../components/feed-states";
import { useSportsTypes, useTrendingMatches } from "../data/getTrending.data";
import type { SportHubSelection } from "../types";
import { RevealResults } from "../widgets/revealResults.widget";
import { TrendingSportsQuizWidget } from "../widgets/trendingSportsQuiz.widget";

/** A trending future card shows at most this many choices. */
const FUTURE_CHOICES = 5;

/** The narrower column most of the trending sections read in. */
const COLUMN = "mx-auto flex w-full max-w-210 min-w-0 flex-col gap-6";

/** Two cards a row from `sm`; a lone card spans the row. */
const PAIR_GRID = "grid grid-cols-1 gap-4 sm:grid-cols-2 [&>:only-child]:col-span-full";

/** Picks and predictions: phones peek at the next card; wider screens fit whole cards, two then three across. */
const PICK_SLIDE =
  "w-[min(88%,340px)] @2xl:w-[calc((100%-var(--spacing)*4)/2)] @5xl:w-[calc((100%-var(--spacing)*8)/3)]";

/** Phones peek at the next future; wider screens fit two whole cards. */
const FUTURE_SLIDE = "w-[min(88%,340px)] @2xl:w-[calc((100%-var(--spacing)*4)/2)]";

type CarouselProps<T> = {
  items: T[];
  keyOf: (item: T) => string;
  /** Names one item in the dots' labels, as in "Show pick 2 of 7". */
  noun: string;
  /** A Tailwind width class for each slide. */
  slideWidth: string;
  children: (item: T) => ReactNode;
};

/** One card per slide, swiped or scrolled sideways; it stops at both ends. */
function Carousel<T>({ items, keyOf, noun, slideWidth, children }: CarouselProps<T>) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [visible, setVisible] = useState(1);
  const count = items.length;
  // One dot per resting position, so a track showing three cards has fewer dots.
  const stops = Math.max(1, count - visible + 1);

  /** The distance from one slide to the next. */
  const step = () => {
    const element = track.current;
    const first = element?.children[0] as HTMLElement | undefined;
    if (!element || !first) return 0;
    return first.offsetWidth + (parseFloat(getComputedStyle(element).columnGap) || 0);
  };

  useEffect(() => {
    const element = track.current;
    if (!element || count < 2) return;
    const measure = () => {
      const style = getComputedStyle(element);
      const inner =
        element.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      const gap = parseFloat(style.columnGap) || 0;
      setVisible(Math.max(1, Math.floor((inner + gap + 1) / (step() || 1))));
    };
    const onScroll = () =>
      setActive(Math.round(element.scrollLeft / (step() || 1)));
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(element);
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      resize.disconnect();
      element.removeEventListener("scroll", onScroll);
    };
  }, [count]);

  function goTo(index: number) {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    track.current?.scrollTo({
      left: index * step(),
      behavior: reduced.matches ? "auto" : "smooth",
    });
  }

  if (count === 0) return null;
  const current = Math.min(active, stops - 1);
  return (
    <div className="@container flex flex-col gap-3">
      {/* Phones run the track to the screen edge; wider screens keep it in the column. */}
      <div
        ref={track}
        className="relative -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 [scrollbar-width:none] @2xl:mx-0 @2xl:scroll-px-0 @2xl:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => (
          <div key={keyOf(item)} className={`${slideWidth} shrink-0 snap-start`}>
            {children(item)}
          </div>
        ))}
      </div>

      {stops > 1 && (
        <div className="flex justify-center">
          {items.slice(0, stops).map((item, index) => (
            <button
              key={keyOf(item)}
              type="button"
              aria-label={`Show ${noun} ${index + 1} of ${count}`}
              aria-current={index === current || undefined}
              onClick={() => goTo(index)}
              className="group grid h-6 place-items-center px-1"
            >
              <span
                className={`block h-1.5 transition-all motion-reduce:transition-none ${
                  index === current
                    ? "w-5 bg-cyan"
                    : "w-1.5 bg-line group-hover:bg-line-strong"
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type QuickTarget = { type: PickType; code: string; outcome: string };

/**
 * A card's option bought in place: `open` starts it on an option, and `sheet`
 * is what to render. The card's guard has already asked a guest to log in.
 */
function useQuickPick() {
  const [target, setTarget] = useState<QuickTarget | null>(null);
  const balance = useCurrentUser()?.coins ?? null;
  const sheet = target ? (
    <QuickPick
      {...target}
      balance={balance}
      location="home_card"
      onPlaced={(coins) => spendCoins(coins)}
      onClose={() => setTarget(null)}
    />
  ) : null;
  return { open: setTarget, sheet };
}

type ContentType = "match" | "race" | "quiz" | "prediction" | "future" | "event" | "reveal_result";

/** The item's code in its page's path: `/match/<id>`, `/quiz/<id>`, `/picks/<type>/<id>`. */
function codeIn(path: string): string {
  const parts = path.split("/").filter(Boolean);
  return readableSegment((parts[0] === "picks" ? parts[2] : parts[1]) ?? "");
}

/**
 * Counts a card opened through one of its links. A guest's tap on a card that
 * needs an account (`guarded`) opens the login gate instead, so it isn't one.
 */
function Opens({
  type,
  guarded = false,
  children,
}: {
  type: ContentType;
  guarded?: boolean;
  children: ReactNode;
}) {
  const { status } = useAuthSession();
  return (
    <div
      className="contents"
      onClickCapture={(event) => {
        const link = event.target instanceof Element ? event.target.closest("a") : null;
        if (!link || (guarded && status !== "authenticated")) return;
        track("web_select_content", {
          content_type: type,
          content_id: codeIn(link.pathname),
          location: "home_trending",
        });
      }}
    >
      {children}
    </div>
  );
}

/** The trending picks, without a heading. */
function TrendingPicks({ picks }: { picks: Prediction[] }) {
  const requireAuth = useRequireAuth();
  const quick = useQuickPick();
  if (picks.length === 0) return null;
  return (
    <section aria-labelledby="trending-picks" className="flex flex-col gap-3">
      <h2
        id="trending-picks"
        className="font-display text-sm font-black uppercase tracking-display text-cyan"
      >
        Trending picks
      </h2>
      <Carousel
        items={picks}
        keyOf={(pick) => pick._id}
        noun="pick"
        slideWidth={PICK_SLIDE}
      >
        {(pick) => (
          <TrendingPredictionsWidget
            prediction={pick}
            onPick={(side) =>
              quick.open({ type: "prediction", code: pick.predictionId, outcome: side })
            }
            guard={() => requireAuth({ intent: "lock a pick" })}
          />
        )}
      </Carousel>
      {quick.sheet}
    </section>
  );
}

/** Fixtures under a heading, in the order the API sent them. */
function MatchesSection({
  id,
  title,
  matches,
}: {
  id: string;
  title: string;
  matches: TrendingFixture[];
}) {
  if (matches.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2
        id={id}
        className="font-display text-sm font-black uppercase tracking-display text-cyan"
      >
        {title}
      </h2>
      <div className={PAIR_GRID}>
        {matches.map((match) => (
          <TrendingMatchWidget key={match._id} match={match} />
        ))}
      </div>
    </section>
  );
}

/** The trending races under their heading, in the order the API sent them. */
function TrendingRaces({ races }: { races: TrendingRace[] }) {
  const visible = races.filter((race) => race.isVisible);
  if (visible.length === 0) return null;
  return (
    <section aria-labelledby="trending-races" className="flex flex-col gap-3">
      <h2
        id="trending-races"
        className="font-display text-sm font-black uppercase tracking-display text-cyan"
      >
        Trending Races
      </h2>
      <div className={PAIR_GRID}>
        {visible.map((race) => (
          <TrendingRaceWidget key={race._id} race={race} />
        ))}
      </div>
    </section>
  );
}

/** The trending quizzes under their heading, in the order the API sent them. */
function TrendingQuizzes({ quizzes }: { quizzes: QuizItem[] }) {
  const requireAuth = useRequireAuth();
  if (quizzes.length === 0) return null;
  return (
    <section aria-labelledby="trending-quizzes" className="flex flex-col gap-3">
      <h2
        id="trending-quizzes"
        className="font-display text-sm font-black uppercase tracking-display text-cyan"
      >
        Trending Quizzes
      </h2>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-2">
        {quizzes.map((quiz) => (
          <TrendingQuiz
            key={quiz._id}
            quiz={quiz}
            guard={() => requireAuth({ intent: "play this quiz" })}
          />
        ))}
      </div>
    </section>
  );
}

/** Every trending event in one panel, in the order the API sent them. */
function TrendingEvents({ events }: { events: TrendingEvent[] }) {
  const requireAuth = useRequireAuth();
  if (events.length === 0) return null;
  return (
    <section aria-labelledby="trending-events" className="flex flex-col gap-3">
      <h2
        id="trending-events"
        className="font-display text-sm font-black uppercase tracking-display text-cyan"
      >
        Trending Events
      </h2>
      {/* Events do not say which sport they are, so the panel keeps its default accent. */}
      <TrendingEventWidget
        sport="trending"
        events={events}
        showAll
        guard={() => requireAuth({ intent: "lock a pick" })}
      />
    </section>
  );
}

/** The trending predictions under their heading, in the order the API sent them. */
function TrendingPredictions({
  predictions,
}: {
  predictions: TrendingPrediction[];
}) {
  const requireAuth = useRequireAuth();
  const quick = useQuickPick();
  if (predictions.length === 0) return null;
  return (
    <section
      aria-labelledby="trending-predictions"
      className="flex flex-col gap-3"
    >
      <h2
        id="trending-predictions"
        className="font-display text-sm font-black uppercase tracking-display text-cyan"
      >
        Trending Predictions
      </h2>
      <Carousel
        items={predictions}
        keyOf={(prediction) => prediction._id}
        noun="prediction"
        slideWidth={PICK_SLIDE}
      >
        {(prediction) => (
          <TrendingPredictionsWidget
            prediction={prediction}
            onPick={(side) =>
              quick.open({ type: "prediction", code: prediction.predictionId, outcome: side })
            }
            guard={() => requireAuth({ intent: "lock a pick" })}
          />
        )}
      </Carousel>
      {quick.sheet}
    </section>
  );
}

/** The trending futures under their heading, in the order the API sent them. */
function TrendingFutures({ futures }: { futures: Future[] }) {
  const requireAuth = useRequireAuth();
  const quick = useQuickPick();
  if (futures.length === 0) return null;
  return (
    <section aria-labelledby="trending-futures" className="flex flex-col gap-3">
      <h2
        id="trending-futures"
        className="font-display text-sm font-black uppercase tracking-display text-cyan"
      >
        Trending Futures
      </h2>
      <Carousel
        items={futures}
        keyOf={(future) => future._id}
        noun="future"
        slideWidth={FUTURE_SLIDE}
      >
        {(future) => (
          <TrendingFutureWidget
            future={future}
            maxChoices={FUTURE_CHOICES}
            onPick={(choiceId) =>
              quick.open({ type: "future", code: future.futureId, outcome: choiceId })
            }
            guard={() => requireAuth({ intent: "lock a pick" })}
          />
        )}
      </Carousel>
      {quick.sheet}
    </section>
  );
}

/**
 * One quiz card per sport the API covers. It loads on its own, so the rest of
 * the feed does not wait for it, and it stays hidden until the list arrives.
 * A card opens its sport's tab, from the top.
 */
function SportsQuizzes({ onSport }: { onSport: (sport: SportHubSelection) => void }) {
  const sports = useSportsTypes();
  if (!sports.data || sports.data.length === 0) return null;
  return (
    <section aria-labelledby="sports-quiz" className="flex flex-col gap-3">
      <h2
        id="sports-quiz"
        className="font-display text-sm font-black uppercase tracking-display text-cyan"
      >
        Sports Quiz
      </h2>
      <div className="grid grid-cols-2 gap-4">
        {sports.data.map((sport) => {
          const tab = sport.sportsType.toLowerCase();
          return (
            <TrendingSportsQuizWidget
              key={sport.sportsType}
              sport={sport.sportsType}
              icon={sport.icon}
              onClick={() => {
                if (!isSportHubSelection(tab)) return;
                onSport(tab);
                window.scrollTo({ top: 0 });
              }}
            />
          );
        })}
      </div>
    </section>
  );
}

/** The TRENDING tab. `onSport` switches the hub to a sport's tab. */
export function TrendingFeed({ onSport }: { onSport: (sport: SportHubSelection) => void }) {
  const trending = useTrendingMatches();

  if (!trending.data) {
    return trending.status === "error" ? (
      <FeedError
        subject="trending"
        error={trending.error}
        onRetry={trending.reload}
      />
    ) : (
      <BentoSkeleton />
    );
  }

  return (
    <>
      <Opens type="prediction" guarded>
        <TrendingPicks picks={trending.data.trendingPicks} />
      </Opens>
      {/* The carousels span the hub; the rest reads in a narrower column. */}
      <div className="flex min-w-0 flex-col gap-6 pb-8">
        <div className={COLUMN}>
          <Opens type="reveal_result" guarded>
            <RevealResults results={trending.data.results} />
          </Opens>
          <Opens type="match">
            <MatchesSection
              id="trending-matches"
              title="Trending Matches"
              matches={trending.data.clubsAndTeamMatches}
            />
          </Opens>
        </div>
        <Opens type="future" guarded>
          <TrendingFutures futures={trending.data.trendingFutures} />
        </Opens>
        <div className={COLUMN}>
          <SportsQuizzes onSport={onSport} />
          <Opens type="match">
            <MatchesSection
              id="more-matches"
              title="More Matches"
              matches={trending.data.trendingMatches}
            />
          </Opens>
          <Opens type="race">
            <TrendingRaces races={trending.data.trendingRaces} />
          </Opens>
          <Opens type="quiz" guarded>
            <TrendingQuizzes quizzes={trending.data.trendingQuizzes} />
          </Opens>
          <Opens type="event" guarded>
            <TrendingEvents events={trending.data.trendingEvents} />
          </Opens>
        </div>
        <Opens type="prediction" guarded>
          <TrendingPredictions predictions={trending.data.trendingPredictions} />
        </Opens>
      </div>
    </>
  );
}
