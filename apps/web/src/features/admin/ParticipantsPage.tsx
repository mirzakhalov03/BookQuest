import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import type { Paginated } from '@bookquest/shared';
import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';
import { AdminScreen } from '@/layouts/AdminLayout';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';
import { Switch } from '@/components/ui/Switch';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { formatCount } from '@/lib/format';
import { useAdminParticipants } from './api/useAdminParticipants';
import { useAdminUnregistered } from './api/useAdminUnregistered';
import { AdminQuery } from './components/AdminQuery';
import { AdminPageHeader } from './components/AdminPageHeader';
import { ParticipantControls, type ParticipantSort } from './components/ParticipantControls';
import { ParticipantsTable } from './components/ParticipantsTable';
import { UnregisteredTable } from './components/UnregisteredTable';
import { useT } from '@/i18n';

const LIMIT = 50;
const SEARCH_DEBOUNCE_MS = 350;

type View = 'registered' | 'unregistered';

/** `/admin/participants` — the roster with contact, plus who started the bot but never registered. */
export function ParticipantsPage() {
  usePullToRefresh();
  const t = useT().admin.participants;
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(() => searchParams.get('q') ?? '');
  const [view, setView] = useState<View>(() =>
    searchParams.get('view') === 'unregistered' ? 'unregistered' : 'registered'
  );
  const query = useDebouncedValue(searchInput.trim(), SEARCH_DEBOUNCE_MS);
  const [sort, setSort] = useState<ParticipantSort>({ field: 'registered', order: 'desc' });

  // In the URL so a refresh, a shared link or Back keeps the search and the tab.
  useEffect(() => {
    setSearchParams(
      { ...(query && { q: query }), ...(view === 'unregistered' && { view }) },
      { replace: true }
    );
  }, [query, view, setSearchParams]);

  return (
    <AdminScreen className="max-w-4xl">
      <div className="flex flex-col gap-3">
        <AdminPageHeader title={t.title} titleClassName="text-4xl" />
        <Switch
          aria-label={t.viewAria}
          options={[
            { value: 'registered', label: t.viewRegistered },
            { value: 'unregistered', label: t.viewUnregistered }
          ]}
          value={view}
          onChange={setView}
          className="self-start"
        />
        <SearchInput
          aria-label={t.searchAria}
          placeholder={view === 'registered' ? t.searchPlaceholder : t.searchUnregisteredPlaceholder}
          maxLength={80}
          value={searchInput}
          onChange={setSearchInput}
          className="max-w-sm"
        />
        {view === 'registered' && <ParticipantControls sort={sort} onSortChange={setSort} />}
      </div>
      {/* Separate components, so only the visible tab's query runs. */}
      {view === 'registered' ? <RegisteredList q={query} sort={sort} /> : <UnregisteredList q={query} />}
    </AdminScreen>
  );
}

function RegisteredList({ q, sort }: { q: string; sort: ParticipantSort }) {
  const t = useT().admin.participants;
  const participants = useAdminParticipants({ q, limit: LIMIT, sort: sort.field, order: sort.order });
  return (
    <PagedList
      query={participants}
      hasQuery={q.length > 0}
      emptyTitle={t.noneTitle}
      countLabel={t.registered}
    >
      {(items) => <ParticipantsTable participants={items} />}
    </PagedList>
  );
}

function UnregisteredList({ q }: { q: string }) {
  const t = useT().admin.participants;
  const users = useAdminUnregistered({ q, limit: LIMIT });
  return (
    <PagedList
      query={users}
      hasQuery={q.length > 0}
      emptyTitle={t.noneUnregisteredTitle}
      emptyBody={t.noneUnregisteredBody}
      countLabel={t.unregistered}
    >
      {(items) => <UnregisteredTable users={items} />}
    </PagedList>
  );
}

interface PagedListProps<T> {
  query: UseInfiniteQueryResult<InfiniteData<Paginated<T>>>;
  hasQuery: boolean;
  emptyTitle: string;
  emptyBody?: string;
  countLabel: (n: string) => string;
  children: (items: T[]) => ReactNode;
}

/** Loading, empty states, the count line and "Show more": everything around a paged admin table. */
function PagedList<T>({ query, hasQuery, emptyTitle, emptyBody, countLabel, children }: PagedListProps<T>) {
  const { common } = useT();
  const t = useT().admin.participants;

  return (
    <AdminQuery query={query} loadingLabel={t.loading}>
      {(data) => {
        const items = data.pages.flatMap((page) => page.items);
        const total = data.pages[0]?.total ?? 0;

        if (items.length === 0) {
          return hasQuery ? (
            <EmptyState title={t.noMatchTitle} titleAs="h2" body={t.noMatchBody} className="flex-1" />
          ) : (
            <EmptyState title={emptyTitle} titleAs="h2" body={emptyBody} className="flex-1" />
          );
        }

        return (
          // Old rows stay up while a new sort/search loads; dimming says the click landed.
          <div
            className={`flex flex-1 flex-col gap-4 transition-opacity duration-150 ${query.isPlaceholderData ? 'opacity-60' : ''}`}
          >
            <p className="m-0 text-sm text-taupe">{hasQuery ? t.found(formatCount(total)) : countLabel(formatCount(total))}</p>
            {children(items)}
            {query.hasNextPage && (
              <Button
                variant="quiet"
                onClick={() => void query.fetchNextPage()}
                disabled={query.isFetchingNextPage}
                className="self-center"
              >
                {query.isFetchingNextPage ? common.loading : t.showMore(formatCount(total - items.length))}
              </Button>
            )}
          </div>
        );
      }}
    </AdminQuery>
  );
}
