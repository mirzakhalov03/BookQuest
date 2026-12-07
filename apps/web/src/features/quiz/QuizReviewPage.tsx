import type { ReactNode } from 'react';
import { Ban, CircleCheck, Clock, SkipForward, TimerOff, type LucideIcon } from 'lucide-react';
import { TRUE_FALSE_OPTION_IDS, type AttemptReview } from '@bookquest/shared';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { OpinionsLink } from '@/components/OpinionsLink';
import { QuestionCard } from '@/components/quiz/QuestionCard';
import { isNotFound } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errorMessage';
import { formatDuration } from '@/lib/format';
import { useAuth } from '@/lib/auth/useAuth';
import { Avatar } from '@/features/profile/components/Avatar';
import { useTelegramBackButton } from '@/hooks/useTelegramBackButton';
import { useQuizReview } from './api/useQuizReview';
import { useQuizSource } from './lib/quizSource';
import { useT } from '@/i18n';

type ReviewItem = AttemptReview['items'][number];

/** An icon and a number; the words stay for screen readers and on hover. */
function Stat({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 tabular-nums" title={label}>
      <Icon className="size-[1.15em] shrink-0" aria-hidden="true" />
      <span className="sr-only">{label}</span>
      {children}
    </span>
  );
}

/** `/quiz/review` — own answers beside the key, what everyone else chose, and why; read-only, opens with the results. */
export function QuizReviewPage() {
  const { home, isTrial } = useQuizSource();
  // The competition's review opens with the results, when `/quiz` redirects to `/results` anyway.
  const back = isTrial ? home : '/results';
  useTelegramBackButton(back);
  const t = useT();
  const { data, error, refetch } = useQuizReview();

  if (!data) {
    if (!error) return <LoadingState label={t.quiz.reviewLoading} />;
    if (isNotFound(error)) {
      return (
        <Screen>
          <EmptyState title={t.quiz.reviewUnavailableTitle} body={errorMessage(error)} />
          <Button to={home} variant="quiet" className="self-center">
            {t.quiz.backToQuiz}
          </Button>
        </Screen>
      );
    }
    return (
      <Screen>
        <ErrorState error={error} onRetry={() => refetch()} />
      </Screen>
    );
  }

  return (
    <Screen className="gap-8">
      <header className="flex flex-col gap-3">
        <h1 className="type-display m-0 text-3xl text-paper">{t.quiz.analysisTitle}</h1>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-lg text-paper-dim">
          <Stat icon={CircleCheck} label={t.quiz.correctAnswers}>
            {data.score}/{data.total}
          </Stat>
          <Stat icon={Clock} label={t.quiz.timeSpent}>
            {formatDuration(data.durationMs)}
          </Stat>
        </div>
      </header>
      <ol className="m-0 flex list-none flex-col gap-4 p-0">
        {data.items.map((item) => (
          <ReviewCard key={item.index} item={item} total={data.items.length} respondents={data.respondents} />
        ))}
      </ol>
      <OpinionsLink />
      <Button to={back} variant="quiet" className="self-center">
        {isTrial ? t.quiz.trial.backToScore : t.quiz.backToResults}
      </Button>
    </Screen>
  );
}

function ReviewCard({ item, total, respondents }: { item: ReviewItem; total: number; respondents: number }) {
  const t = useT().quiz;
  const { user } = useAuth();
  return (
    <li className="flex flex-col gap-4 rounded-box border border-paper/10 bg-paper/[0.03] p-4">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="type-label">{t.questionOf(item.index + 1, total)}</span>
        <span className="flex items-center gap-3 text-taupe">
          {item.voided && <Stat icon={Ban} label={t.voided} />}
          {item.outcome === 'timeout' && <Stat icon={TimerOff} label={t.outcome.timeout} />}
          {(item.outcome ?? 'unserved') === 'unserved' && <Stat icon={SkipForward} label={t.outcome.unserved} />}
          {item.elapsedMs != null && (
            <Stat icon={Clock} label={t.timeSpent}>
              {formatDuration(item.elapsedMs)}
            </Stat>
          )}
        </span>
      </div>
      <QuestionCard
        question={{ type: item.options.every((option) => (TRUE_FALSE_OPTION_IDS as readonly string[]).includes(option.id)) ? 'true_false' : 'mcq', prompt: item.prompt, options: item.options }}
        selectedOptionId={item.selectedOptionId}
        lockedOptionId={item.selectedOptionId}
        revealCorrectOptionId={item.correctOptionId}
        disabled
        shareOf={(id) => (respondents > 0 ? Math.round(((item.picks[id] ?? 0) / respondents) * 100) : 0)}
        // Your mascot stands on your pick.
        selectedMark={
          <span className="shrink-0" title={t.yourAnswer}>
            <Avatar name={user?.participant?.fullName ?? user?.firstName ?? ''} avatar={user?.avatar} className="w-9" />
            <span className="sr-only">{t.yourAnswer}</span>
          </span>
        }
        onSelect={() => {}}
      />
      {item.voided && <p className="m-0 text-sm text-taupe">{t.questionVoided}</p>}
      {item.explanation && (
        <div className="flex flex-col gap-1 rounded-box bg-ash p-4">
          <p className="m-0 text-sm font-semibold text-correct">{t.whyCorrect}</p>
          <p className="m-0 whitespace-pre-line text-paper-dim">{item.explanation}</p>
        </div>
      )}
    </li>
  );
}
