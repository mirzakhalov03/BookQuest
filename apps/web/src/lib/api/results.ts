import { useQuery } from '@tanstack/react-query';
import type { QuestResults } from '@bookquest/shared';
import { api } from './client';

// In `lib/` because Home and Results both read it (spec §4 rule 1).

/**
 * Its own root, mirroring `questArchiveKeys` — invalidating "the published
 * results" is a different event from invalidating "the current quest", even
 * though both come from the same edition.
 */
export const resultsKeys = {
  all: ['results'] as const,
  current: () => [...resultsKeys.all, 'current'] as const
};

export function useQuestResults({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: resultsKeys.current(),
    enabled,
    queryFn: () => api.get<QuestResults>('/quests/current/results')
  });
}
