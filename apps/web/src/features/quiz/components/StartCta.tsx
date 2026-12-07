import { useMemo } from 'react';
import type { QuizOverview } from '@bookquest/shared';
import { Countdown } from '@/components/ui/Countdown';
import { useCountdown } from '@/hooks/useCountdown';
import { formatLongDate } from '@/lib/format';
import { serverNow } from '../lib/serverClock';
import { StartButton } from './StartButton';
import { useT } from '@/i18n';

interface StartCtaProps {
  window: NonNullable<QuizOverview['window']>;
  quiz: QuizOverview['quiz'];
  onWindowChange: () => void;
}

/** The `open` hero (§6): readiness should be unmistakable. */
export function StartCta({ window: quizWindow, quiz, onWindowChange }: StartCtaProps) {
  const t = useT().quiz;

  const closesAt = useMemo(() => new Date(quizWindow.closesAt), [quizWindow.closesAt]);
  // Ticks this component each second, so the late-start warning appears on time.
  useCountdown(closesAt);
  const leftMs = closesAt.getTime() - serverNow();
  const lateStart = quiz !== null && leftMs < quiz.totalSeconds * 1000;
  const leftMin = Math.max(1, Math.ceil(leftMs / 60_000));

  return (
    <section className="flex flex-col items-center gap-5 text-center">
      <p className="type-label text-ember">{t.isOpen}</p>
      <StartButton onFailed={onWindowChange} />
      {lateStart && (
        <p role="note" className="m-0 max-w-sm text-amber">
          {t.lateStart(leftMin)}
        </p>
      )}
      <Countdown label={t.closesIn} target={closesAt} dateText={formatLongDate(closesAt)} onComplete={onWindowChange} />
    </section>
  );
}
