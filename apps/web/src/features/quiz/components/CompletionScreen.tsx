import { useMemo } from 'react';
import type { AttemptState } from '@bookquest/shared';
import { CalendarClock, Gift, House, ListChecks, Timer } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useCountdown } from '@/hooks/useCountdown';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { formatDuration, formatLongDate } from '@/lib/format';
import { useT } from '@/i18n';
import type { CountdownPart } from '@/i18n/en/quiz';
import { useQuizSource } from '../lib/quizSource';
import { ConfettiCanvas } from './ConfettiCanvas';

const CARD =
  'done-rise done-rise--mid relative z-10 flex w-full max-w-xs flex-col items-center gap-2 rounded-box border border-gold/40 bg-ash/80 px-5 py-5 shadow-[0_20px_50px_-24px_rgba(200,162,74,0.55)] backdrop-blur-sm';

interface CompletionScreenProps {
  resultsAt: string | null;
  /** Finalised by the window closing rather than the last answer. */
  closedEarly?: boolean;
  reviewAvailable?: boolean;
  /** An organiser's trial has no results day, so its score shows here. */
  trialResult?: NonNullable<AttemptState['result']>;
}

/** The finish line: celebrate, say when results land, and point to what's next. No score in the competition: results stay sealed. */
export function CompletionScreen({ resultsAt, closedEarly = false, reviewAvailable = false, trialResult }: CompletionScreenProps) {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const q = useT().quiz;

  return (
    <div className="relative flex flex-1 flex-col items-center justify-center gap-8 py-6 text-center">
      {!reducedMotion && <ConfettiCanvas />}

      <header className="done-rise relative z-10 flex flex-col items-center gap-3">
        <span aria-hidden className="done-popper text-7xl leading-none">
          🎉
        </span>
        <p className="type-label m-0 text-ember">{q.completeLabel}</p>
        <h1 className="type-display m-0 text-5xl text-paper">{q.done.title}</h1>
        <p className="m-0 max-w-xs text-lg text-paper-dim">{q.done.body}</p>
        {closedEarly && (
          <p className="m-0 max-w-xs text-sm text-taupe">{q.closedEarly}</p>
        )}
      </header>

      {trialResult ? <ScoreCard result={trialResult} /> : <ResultsCard resultsAt={resultsAt} />}
      {trialResult ? <TrialNav /> : <CompetitionNav reviewAvailable={reviewAvailable} />}
    </div>
  );
}

function CompetitionNav({ reviewAvailable }: { reviewAvailable: boolean }) {
  const q = useT().quiz;
  return (
    <nav className="done-rise done-rise--late relative z-10 flex w-full max-w-xs flex-col gap-3">
      <Button to="/" className="min-h-14 gap-2 text-base">
        <House aria-hidden className="h-5 w-5" />
        {q.done.home}
      </Button>
      <Button to="/prizes" variant="gold" className="min-h-14 gap-2 text-base">
        <Gift aria-hidden className="h-5 w-5" />
        {q.done.prizes}
      </Button>
      {reviewAvailable && (
        <Button to="/quiz/review" variant="quiet">
          {q.reviewAnswers}
        </Button>
      )}
    </nav>
  );
}

function TrialNav() {
  const q = useT().quiz;
  const { home } = useQuizSource();
  return (
    <nav className="done-rise done-rise--late relative z-10 flex w-full max-w-xs flex-col gap-3">
      <Button to={`${home}/review`} className="min-h-14 gap-2 text-base">
        <ListChecks aria-hidden className="h-5 w-5" />
        {q.reviewAnswers}
      </Button>
      <Button to="/admin/quizzes" variant="quiet">
        {q.trial.backToAdmin}
      </Button>
    </nav>
  );
}

function ScoreCard({ result }: { result: NonNullable<AttemptState['result']> }) {
  const q = useT().quiz;
  return (
    <section className={CARD}>
      <p className="type-label m-0 text-gold-soft">{q.trial.score}</p>
      <p className="type-display m-0 text-5xl tabular-nums text-paper">
        {result.score} / {result.total}
      </p>
      <p className="m-0 flex items-center gap-2 tabular-nums text-paper-dim">
        <Timer aria-hidden className="h-4 w-4" />
        <span className="sr-only">{q.timeSpent}</span>
        {formatDuration(result.durationMs)}
      </p>
    </section>
  );
}

/** The one date that matters now, with a live countdown so it reads as "soon", not as a fact to remember. */
function ResultsCard({ resultsAt }: { resultsAt: string | null }) {
  const target = useMemo(() => (resultsAt ? new Date(resultsAt) : null), [resultsAt]);
  const left = useCountdown(target);
  const q = useT().quiz;
  const parts: CountdownPart[] = [];
  if (left.days > 0) parts.push([String(left.days), 'd']);
  if (left.days > 0 || left.hours > 0) parts.push([String(left.hours), 'h']);
  parts.push([String(left.minutes), 'm']);
  if (left.days === 0) parts.push([String(left.seconds).padStart(2, '0'), 's']);

  return (
    <section className={CARD}>
      <p className="type-label m-0 flex items-center gap-2 text-gold-soft">
        <CalendarClock aria-hidden className="h-4 w-4" />
        {q.done.resultsLabel}
      </p>
      {target ? (
        <>
          <p className="type-display m-0 text-2xl text-paper">{formatLongDate(target)}</p>
          <p className="m-0 tabular-nums text-paper-dim">{q.done.resultsIn(parts)}</p>
        </>
      ) : (
        <p className="type-display m-0 text-2xl text-paper">{q.done.resultsSoon}</p>
      )}
    </section>
  );
}
