import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import type { Opinion, OpinionPage, WriteOpinionPayload } from '@bookquest/shared';
import { api } from '@/lib/api/client';

const opinionsKey = ['opinions'] as const;
const POLL_MS = 3_000;

/** The chat, newest first, kept live by polling while the page is open. */
export function useOpinions() {
  return useInfiniteQuery({
    queryKey: opinionsKey,
    queryFn: ({ pageParam, signal }) =>
      api.get<OpinionPage>(pageParam ? `/opinions?cursor=${pageParam}` : '/opinions', { signal }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    staleTime: 0,
    // Each poll refetches every loaded page, so slow down as they add up.
    refetchInterval: (query) => POLL_MS * Math.max(1, query.state.data?.pages.length ?? 1)
  });
}

type Chat = InfiniteData<OpinionPage, string | null>;

/** A poll already in flight would overwrite the patch with the older list, so it is cancelled first. */
async function patchChat(queryClient: QueryClient, patch: (items: Opinion[], page: number) => Opinion[]) {
  await queryClient.cancelQueries({ queryKey: opinionsKey });
  queryClient.setQueryData<Chat>(opinionsKey, (chat) =>
    chat && { ...chat, pages: chat.pages.map((page, index) => ({ ...page, items: patch(page.items, index) })) }
  );
  void queryClient.invalidateQueries({ queryKey: opinionsKey });
}

export function useCreateOpinion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: WriteOpinionPayload) => api.post<Opinion>('/opinions', payload),
    onSuccess: (opinion) =>
      patchChat(queryClient, (items, page) =>
        page === 0 ? [opinion, ...items.filter((item) => item.id !== opinion.id)] : items
      )
  });
}

export function useEditOpinion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: WriteOpinionPayload & { id: string }) => api.patch<Opinion>(`/opinions/${id}`, payload),
    onSuccess: (opinion) => patchChat(queryClient, (items) => items.map((item) => (item.id === opinion.id ? opinion : item)))
  });
}

export function useDeleteOpinion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete<{ id: string }>(`/opinions/${id}`),
    onSuccess: ({ id }) => patchChat(queryClient, (items) => items.filter((item) => item.id !== id))
  });
}
