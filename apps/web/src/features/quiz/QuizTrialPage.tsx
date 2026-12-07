import { Screen } from '@/components/layout/Screen';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Button } from '@/components/ui/Button';
import { useTelegramBackButton } from '@/hooks/useTelegramBackButton';
import { useQuizOverview } from './api/useQuizOverview';
import { CompletionScreen } from './components/CompletionScreen';
import { OverviewCard, QuizCard } from './components/OverviewCard';
import { RulesCard } from './components/RulesSheet';
import { StartButton } from './components/StartButton';
import { useT } from '@/i18n';

/** `/quiz/trial` — an organiser's one private run of the closed quiz; afterwards, their saved result. */
export function QuizTrialPage() {
  useTelegramBackButton('/admin/quizzes');
  const t = useT().quiz;
  const { data: overview, error, refetch } = useQuizOverview();

  if (!overview) {
    if (!error) return <LoadingState label={t.opening} />;
    return (
      <Screen>
        <ErrorState error={error} onRetry={() => refetch()} />
      </Screen>
    );
  }

  return <Screen className="flex-1 justify-center gap-6">{renderBody()}</Screen>;

  function renderBody() {
    const { state, quiz, attempt } = overview!;
    switch (state) {
      case 'open':
        return (
          <QuizCard label={t.trial.label} title={quiz?.title ?? t.theQuiz}>
            {quiz?.description && <p className="m-0 max-w-prose text-paper-dim">{quiz.description}</p>}
            <section className="flex flex-col items-center gap-4">
              <StartButton onFailed={() => void refetch()} />
              <p className="m-0 max-w-xs text-sm text-taupe">{t.trial.note}</p>
            </section>
            <RulesCard />
          </QuizCard>
        );
      case 'completed':
        return (
          <CompletionScreen
            resultsAt={null}
            trialResult={{ score: attempt?.score ?? 0, total: attempt?.total ?? 0, durationMs: attempt?.durationMs ?? 0 }}
          />
        );
      case 'upcoming':
      case 'not_configured':
        return (
          <EmptyState
            title={t.trial.notYetTitle}
            body={t.trial.notYetBody}
            action={<Button to="/admin/quizzes" variant="quiet">{t.trial.backToAdmin}</Button>}
          />
        );
      default:
        return <OverviewCard overview={overview!} quest={undefined} onRefresh={() => void refetch()} />;
    }
  }
}
