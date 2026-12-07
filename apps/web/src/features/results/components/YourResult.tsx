import { ArrowDown } from 'lucide-react';
import type { ResultEntry } from '@bookquest/shared';
import { formatCount, formatDuration } from '@/lib/format';
import { haptic } from '@/lib/telegram';
import { useT } from '@/i18n';

interface YourResultProps {
  entry: ResultEntry;
  finishedCount: number;
  /** Takes the reader to their row in the list. */
  onFind: () => void;
}

/** Your own place first, so nobody has to scroll the board looking for themselves. */
export function YourResult({ entry, finishedCount, onFind }: YourResultProps) {
  const t = useT();
  return (
    <button
      type="button"
      className="your-result"
      onClick={() => {
        haptic('select');
        onFind();
      }}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm text-paper-dim">{t.results.yourResult}</span>
        <span className="type-display text-3xl text-paper">{t.home.place(entry.rank)}</span>
        <span className="text-sm text-paper-dim">{t.results.amongFinishers(finishedCount, formatCount(finishedCount))}</span>
      </span>
      <span className="flex flex-col items-end gap-1 tabular-nums">
        <span className="text-xl font-semibold text-paper">
          {entry.score}/{entry.total}
        </span>
        <span className="text-sm text-paper-dim">{formatDuration(entry.durationMs)}</span>
      </span>
      <ArrowDown className="size-4 shrink-0 text-amber" aria-hidden="true" />
    </button>
  );
}
