import type { Ref } from 'react';
import type { ResultEntry } from '@bookquest/shared';
import { ParticipantNumeral } from '@/components/ui/ParticipantNumeral';
import { formatDuration } from '@/lib/format';
import { useT } from '@/i18n';

interface LeaderboardRowProps {
  entry: ResultEntry;
  highlight?: boolean;
  /** The signed-in reader's own row. */
  isYou?: boolean;
  ref?: Ref<HTMLLIElement>;
}

/**
 * One ranked row; `highlight` marks the top five. `rank` and `number` both come straight off the entry — the
 * frontend renders the server's ranking, it never derives one (spec §4 rule
 * 4). Score and duration share a cell rather than each getting a grid column
 * of their own: four columns hold on a 390px screen, five don't.
 *
 * Promoted here from `features/results/` — the admin results inspection
 * reads the exact same `QuestResults` shape and needs the exact same row,
 * so it reuses this rather than a feature importing another feature's
 * internals (spec §4 rule 1).
 */
export function LeaderboardRow({ entry, highlight = false, isYou = false, ref }: LeaderboardRowProps) {
  const t = useT();
  const tone = isYou ? 'leaderboard-row--you' : highlight ? 'leaderboard-row--top' : '';
  return (
    <li ref={ref} className={`leaderboard-row ${tone}`}>
      <span className="leaderboard-row__rank">{entry.rank}</span>
      <ParticipantNumeral value={entry.number} className="leaderboard-row__number" />
      <span className="leaderboard-row__name">
        {entry.fullName}{' '}
        {isYou && <span className="leaderboard-row__you">{t.results.you}</span>}
      </span>
      <span className="leaderboard-row__meta">
        {entry.score}/{entry.total} · {formatDuration(entry.durationMs)}
      </span>
    </li>
  );
}
