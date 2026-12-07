import { useQuery } from '@tanstack/react-query';
import type { AttemptReview } from '@bookquest/shared';
import { api } from '@/lib/api/client';
import { useQuizSource } from '../lib/quizSource';

/** Own answers with the key; the API 404s until results are announced. */
export function useQuizReview() {
  const { api: base, keys } = useQuizSource();
  return useQuery({
    queryKey: keys.review(),
    queryFn: ({ signal }) => api.get<AttemptReview>(`${base}/attempt/review`, { timeoutMs: 8000, signal }),
    staleTime: 60_000,
    retry: false
  });
}
