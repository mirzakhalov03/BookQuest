import { useQuery } from '@tanstack/react-query';
import type { QuizOverview } from '@bookquest/shared';
import { api } from '@/lib/api/client';
import { timed } from '../lib/serverClock';
import { useQuizSource } from '../lib/quizSource';

/** `/quiz` for a signed-in reader. Fresh on every visit and focus: the state turns on the clock. */
export function useQuizOverview(enabled = true) {
  const { api: base, keys } = useQuizSource();
  return useQuery({
    queryKey: keys.me(),
    queryFn: ({ signal }) => timed(() => api.get<QuizOverview>(`${base}/me`, { timeoutMs: 8000, signal })),
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: true
  });
}
