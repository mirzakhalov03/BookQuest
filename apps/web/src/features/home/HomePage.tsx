import { useMemo, useReducer } from 'react';
import { isResultsOut, type Quest } from '@bookquest/shared';
import { useCurrentQuest, useRefreshCurrentQuest } from '@/lib/api/quest';
import { useQuestResults } from '@/lib/api/results';
import { BookStage } from './components/BookStage';
import { StageAside } from './components/StageAside';
import { QuestAction } from './components/QuestAction';
import { PrizesCta } from './components/PrizesCta';
import { WinnersStage } from './components/WinnersStage';
import { Countdown } from '@/components/ui/Countdown';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Screen } from '@/components/layout/Screen';
import { TopBar } from '@/components/layout/TopBar';
import { isNotFound } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errorMessage';
import { formatLongDate } from '@/lib/format';
import { useT, type Messages } from '@/i18n';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';

/**
 * The stage every other screen is measured against. `BookStage` and
 * `StageAside` lay out the book itself; `Countdown` and `QuestAction` read
 * `quest.phase` to say what's happening and what to do about it — neither
 * derives the phase, both just render what the API already computed
 * (spec §4 rule 4).
 */
export function HomePage() {
  usePullToRefresh();
  const t = useT();
  const { data: quest, isPending, error, refetch } = useCurrentQuest();
  const refreshQuest = useRefreshCurrentQuest();
  // `resultsAt` passing changes nothing in the quest itself, so the refetch alone wouldn't re-render.
  const [, recheckClock] = useReducer((n: number) => n + 1, 0);

  const resultsOut = quest !== undefined && isResultsOut(quest);
  const results = useQuestResults({ enabled: resultsOut });

  // Memoised on the ISO string, not recreated every render — a fresh Date
  // instance each render would change useCountdown's effect dependency every
  // time, re-firing the effect and looping (setTime -> render -> new Date ->
  // ...). `null` (results are out) flows straight through to a frozen
  // `useCountdown(null)`.
  const targetIso = quest ? countdownTargetIso(quest) : null;
  const target = useMemo(() => (targetIso ? new Date(targetIso) : null), [targetIso]);

  if (isPending) return <LoadingState label={t.home.loading} />;

  if (error) {
    // A quest-free gap between editions is a normal condition, not a failure
    // (spec, plan Phase 3) — it gets the invitation, not the retry button.
    // Still carries `TopBar` (no year — there is no current quest to read one
    // from): between editions is exactly when an admin broadcast is likeliest,
    // and the bell is otherwise unreachable from this branch.
    if (isNotFound(error)) {
      return (
        <>
          <TopBar />
          <Screen>
            <EmptyState title={errorMessage(error)} body={t.common.checkBackNextEdition} />
          </Screen>
        </>
      );
    }
    return (
      <>
        <TopBar />
        <Screen>
          <ErrorState error={error} onRetry={() => refetch()} />
        </Screen>
      </>
    );
  }

  if (resultsOut && results.isPending) return <LoadingState label={t.results.loading} />;

  // Nobody finished, or the results didn't load: the book keeps the stage, and the button still leads to `/results`.
  const winners = resultsOut ? (results.data?.podium ?? []) : [];
  if (winners.length > 0) {
    return (
      // Clipped: the side beams reach past the screen edge.
      <div className="view--home flex flex-1 flex-col overflow-x-clip" data-phase={quest.phase}>
        <TopBar year={quest.year} />
        <main className="home">
          <WinnersStage book={quest.book} winners={winners} />
          <QuestAction quest={quest} />
        </main>
      </div>
    );
  }

  return (
    <div className="view--home flex flex-1 flex-col" data-phase={quest.phase}>
      <TopBar year={quest.year} />

      <main className="home">
        <div className="stage">
          {quest.book ? (
            <StageAside variant="left" title={quest.book.title} author={quest.book.author} />
          ) : (
            <StageAside variant="left" title={null} />
          )}

          <BookStage book={quest.book} />

          <StageAside
            variant="right"
            pages={quest.book?.pages ?? null}
            quizOpensAt={quest.quizOpensAt}
            participantCount={quest.participantCount}
          />
        </div>

        <Countdown
          label={quest.phase === 'finished' && target ? t.results.publishedIn : t.home.countdown[quest.phase]}
          target={target}
          dateText={countdownDateText(quest, t)}
          onComplete={() => {
            refreshQuest();
            recheckClock();
          }}
        />

        <QuestAction quest={quest} />
        <PrizesCta prizes={quest.prizes} phase={quest.phase} />
      </main>
    </div>
  );
}

/** `null` means frozen — once results are out there is nothing left to count down to. */
function countdownTargetIso(quest: Quest): string | null {
  switch (quest.phase) {
    case 'upcoming':
      return quest.opensAt;
    case 'reading':
      return quest.readingDeadline;
    case 'quiz':
      return quest.quizClosesAt;
    case 'finished':
      return isResultsOut(quest) ? null : quest.resultsAt;
  }
}

/**
 * The prototype has no `upcoming` phase to borrow copy from — TBD-2 (the
 * fifth QuestAction row) postdates it. "Reading opens in" mirrors "Quiz
 * closes in" 's shape (verb + "in") rather than reusing "Reading deadline",
 * which only reads right once the reading period has actually started.
 */


/**
 * The line under the clock. `finished` names `resultsAt`, not the quiz's
 * close time, whether the clock is still running to it or frozen after it.
 */
function countdownDateText(quest: Quest, t: Messages): string {
  switch (quest.phase) {
    case 'upcoming':
      return formatLongDate(quest.opensAt);
    case 'reading':
      return formatLongDate(quest.readingDeadline);
    case 'quiz':
      return formatLongDate(quest.quizClosesAt);
    case 'finished':
      return t.home.resultsPublished(formatLongDate(quest.resultsAt));
  }
}
