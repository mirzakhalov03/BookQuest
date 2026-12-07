import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { Screen } from '@/components/layout/Screen';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Spinner } from '@/components/ui/Spinner';
import { errorMessage } from '@/lib/api/errorMessage';
import { formatCount } from '@/lib/format';
import { useUiStore } from '@/stores/ui.store';
import { useT } from '@/i18n';
import type { Opinion } from '@bookquest/shared';
import { useDeleteOpinion, useOpinions } from './api/useOpinions';
import { useChatScroll } from './hooks/useChatScroll';
import { useKeyboardInset } from './hooks/useKeyboardInset';
import { MessageComposer } from './components/MessageComposer';
import { MessageList } from './components/MessageList';

/** `/feedback` — an open group chat about the project: anyone reads, anyone signed in writes. */
export function OpinionsPage() {
  const t = useT().opinions;
  const { data, error, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = useOpinions();
  // The API pages newest first; a chat reads oldest first.
  const messages = useMemo(() => data?.pages.flatMap((page) => page.items).reverse(), [data]);

  if (!messages) {
    if (!error) return <LoadingState label={t.loading} />;
    return (
      <Screen>
        <ErrorState error={error} onRetry={() => void refetch()} />
      </Screen>
    );
  }

  return (
    <Chat
      messages={messages}
      total={data?.pages[0]?.total ?? messages.length}
      loadOlder={hasNextPage && !isFetchingNextPage ? () => void fetchNextPage() : null}
      isLoadingOlder={isFetchingNextPage}
    />
  );
}

/** A button that takes focus closes the keyboard, and the layout moves it out from under the finger mid-tap. */
function keepKeyboard(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest('button') && !event.target.closest('dialog')) event.preventDefault();
}

interface ChatProps {
  messages: Opinion[];
  total: number;
  /** Null while there is nothing older, or it is already loading. */
  loadOlder: (() => void) | null;
  isLoadingOlder: boolean;
}

function Chat({ messages, total, loadOlder, isLoadingOlder }: ChatProps) {
  const t = useT();
  const { bar, isAway, unread, toBottom } = useChatScroll(messages);
  const keyboardInset = useKeyboardInset();
  const top = useOnVisible(loadOlder);
  const [editing, setEditing] = useState<Opinion | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  return (
    // The edge stretch would bend the input bar, and polling makes pull-to-refresh pointless.
    <div className="chat" data-no-overscroll onMouseDown={keepKeyboard}>
      <header className="chat__head">
        <div className="chat__title">
          <h1>{t.opinions.title}</h1>
          <p>{t.opinions.summary(total, formatCount(total))}</p>
        </div>
      </header>

      <div ref={top} aria-hidden="true" />
      {isLoadingOlder && <Spinner className="mx-auto my-2" />}

      {messages.length === 0 ? (
        <EmptyState titleAs="h2" title={t.opinions.emptyTitle} body={t.opinions.emptyBody} />
      ) : (
        <MessageList messages={messages} onEdit={setEditing} onDelete={setDeletingId} />
      )}

      <div ref={bar} className="chat__bar" style={keyboardInset > 0 ? { bottom: keyboardInset } : undefined}>
        {isAway && (
          <button type="button" className="chat__jump" aria-label={t.opinions.toLatest} onClick={() => toBottom()}>
            {unread > 0 && <span className="chat__unread">{unread}</span>}
            <ChevronDown aria-hidden="true" className="size-6" />
          </button>
        )}
        <MessageComposer editing={editing} onEditEnd={() => setEditing(null)} />
      </div>

      <DeleteSheet id={deletingId} onClose={() => setDeletingId(null)} />
    </div>
  );
}

/** Calls back when the element scrolls near; re-arms whenever the callback changes. */
function useOnVisible(callback: (() => void) | null) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef(callback);
  useEffect(() => {
    latest.current = callback;
  });

  const isArmed = callback !== null;
  useEffect(() => {
    if (!isArmed || !ref.current) return;
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && latest.current?.(), {
      rootMargin: '300px 0px'
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [isArmed]);

  return ref;
}

function DeleteSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const t = useT();
  const remove = useDeleteOpinion();
  const showToast = useUiStore((state) => state.showToast);

  const confirm = () => {
    if (id) remove.mutate(id, { onError: (error) => showToast(errorMessage(error)), onSettled: onClose });
  };

  return (
    <Sheet
      open={id !== null}
      onClose={onClose}
      title={t.opinions.deleteTitle}
      actions={
        <>
          <Button variant="quiet" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button disabled={remove.isPending} onClick={confirm}>
            {t.opinions.delete}
          </Button>
        </>
      }
    >
      <p className="m-0 text-paper-dim">{t.opinions.deleteBody}</p>
    </Sheet>
  );
}
