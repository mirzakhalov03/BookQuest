import type { ReactNode } from 'react';
import { Check, X } from 'lucide-react';

export type OptionState = 'idle' | 'selected' | 'locked' | 'correct' | 'wrong';

interface OptionButtonProps {
  /** A-F for multiple choice; `null` for True/False, which has no letter badge. */
  letter: string | null;
  text: string;
  state: OptionState;
  disabled?: boolean;
  /** Review only: the percentage of readers who chose this. */
  share?: number;
  /** Review only: marks the reader's own pick. */
  mark?: ReactNode;
  onClick: () => void;
}

const STATE_STYLES: Record<OptionState, string> = {
  idle: 'border-paper/15 bg-ash text-paper hover:border-paper/35 active:bg-ash-hi',
  selected: 'border-ember bg-ash-hi text-paper',
  locked: 'border-ember bg-ember text-[#170F09]',
  correct: 'border-correct bg-correct/15 text-correct',
  wrong: 'border-wrong bg-wrong/10 text-wrong'
};

const BADGE_STYLES: Record<OptionState, string> = {
  idle: 'border-paper/25 text-taupe',
  selected: 'border-ember bg-ember text-[#170F09]',
  locked: 'border-[#170F09]/60 text-[#170F09]',
  correct: 'border-correct bg-correct text-[#170F09]',
  wrong: 'border-wrong bg-wrong text-[#170F09]'
};

export function OptionButton({ letter, text, state, disabled = false, share, mark, onClick }: OptionButtonProps) {
  const marked = state === 'selected' || state === 'locked' || state === 'correct';

  return (
    <button
      type="button"
      aria-pressed={state === 'selected' || state === 'locked'}
      disabled={disabled}
      onClick={onClick}
      className={`relative isolate flex min-h-14 w-full items-center gap-3 rounded-box border px-4 py-3 text-left text-base font-medium transition-colors duration-150 motion-reduce:transition-none disabled:cursor-default ${STATE_STYLES[state]}`}
    >
      {share !== undefined && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 -z-10 rounded-[inherit] bg-current opacity-10"
          style={{ width: `${share}%` }}
        />
      )}
      {letter && (
        <span
          aria-hidden
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-chip border text-sm font-semibold ${BADGE_STYLES[state]}`}
        >
          {letter}
        </span>
      )}
      <span className="min-w-0 flex-1 break-words">{text}</span>
      {/* Stacked on the narrowest phones, so the answer keeps enough width to read. */}
      <span className="flex shrink-0 items-center gap-3 empty:hidden max-[359px]:flex-col max-[359px]:gap-1">
        {mark}
        {share !== undefined && <span className="text-sm tabular-nums">{share}%</span>}
        {marked && <Check aria-hidden className="h-5 w-5" />}
        {state === 'wrong' && <X aria-hidden className="h-5 w-5" />}
      </span>
    </button>
  );
}
