import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import type { Paginated, UnregisteredUser } from '@bookquest/shared';
import { api } from '@/lib/api/client';
import { adminKeys } from './adminKeys';

export interface UnregisteredFilters {
  q: string;
  limit: number;
}

/** `GET /admin/participants/unregistered`: started the bot, no registration yet. Pages like the roster. */
export function useAdminUnregistered(filters: UnregisteredFilters) {
  const { q, limit } = filters;

  return useInfiniteQuery({
    queryKey: adminKeys.unregistered(filters),
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ page: String(pageParam), limit: String(limit) });
      if (q) params.set('q', q);
      return api.get<Paginated<UnregisteredUser>>(`/admin/participants/unregistered?${params.toString()}`);
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    placeholderData: keepPreviousData
  });
}
