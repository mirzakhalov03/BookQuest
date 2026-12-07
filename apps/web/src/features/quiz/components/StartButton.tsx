import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { errorMessage } from '@/lib/api/errorMessage';
import { ApiRequestError } from '@/lib/api/client';
import { haptic } from '@/lib/telegram';
import { useUiStore } from '@/stores/ui.store';
import { useStartAttempt } from '../api/useAttempt';
import { useQuizSource } from '../lib/quizSource';
import { RulesSheet } from './RulesSheet';
import { useT } from '@/i18n';

/** Start, the rules, then straight into the first question. `onFailed` re-reads a state that may have moved on. */
export function StartButton({ onFailed }: { onFailed: () => void }) {
  const navigate = useNavigate();
  const t = useT().quiz;
  const { home } = useQuizSource();
  const showToast = useUiStore((s) => s.showToast);
  const start = useStartAttempt();
  const [rulesOpen, setRulesOpen] = useState(false);

  const begin = () => {
    haptic('action');
    start.mutate(undefined, {
      // Router state, not a flag in storage: a reload of the play screen must not auto-serve.
      onSuccess: () => navigate(`${home}/play`, { state: { autoStart: true } }),
      onError: (error) => {
        setRulesOpen(false);
        showToast(error instanceof ApiRequestError ? errorMessage(error) : t.startFailed);
        onFailed();
      }
    });
  };

  return (
    <>
      <Button
        type="button"
        className="min-h-16 w-full max-w-xs animate-breathe text-lg motion-reduce:animate-none"
        onClick={() => setRulesOpen(true)}
      >
        {t.start}
      </Button>
      <RulesSheet open={rulesOpen} busy={start.isPending} onClose={() => setRulesOpen(false)} onReady={begin} />
    </>
  );
}
