import { useState } from 'react';
import { Award, CheckCheck, ChevronRight, ImageIcon, Megaphone } from 'lucide-react';
import type { Notification } from '@bookquest/shared';
import { Screen } from '@/components/layout/Screen';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { FormattedText } from '@/components/FormattedText';
import { formatLongDate, formatTimeAgo } from '@/lib/format';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useTelegramBackButton } from '@/hooks/useTelegramBackButton';
import { useT } from '@/i18n';
import { useNotifications } from './api/useNotifications';
import { useMarkAllNotificationsRead, useMarkNotificationRead } from './api/useMarkNotificationRead';

const KIND_ICON = { broadcast: Megaphone, system: Award } as const;

// Broadcasts all carry the app name as their title, so the kind says more.
function useHeadingOf() {
  const { kind } = useT().notifications;
  return (n: Notification) => (n.kind === 'broadcast' ? kind.broadcast : n.title);
}

export function NotificationsPage() {
  usePullToRefresh();
  useTelegramBackButton('/');
  const t = useT().notifications;
  const headingOf = useHeadingOf();
  const notifications = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const [openId, setOpenId] = useState<string | null>(null);

  if (notifications.isPending) return <LoadingState label={t.loading} />;
  if (notifications.error) {
    return <ErrorState error={notifications.error} onRetry={() => void notifications.refetch()} />;
  }

  const { items, unreadCount } = notifications.data;
  const open = items.find((item) => item.id === openId) ?? null;

  function openMessage(notification: Notification) {
    setOpenId(notification.id);
    if (!notification.readAt) markRead.mutate(notification.id);
  }

  return (
    <Screen className="gap-5">
      <header className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="type-display m-0 text-2xl text-paper">{t.title}</h1>
          {items.length > 0 && (
            <p className="m-0 text-sm text-taupe">
              {unreadCount > 0 ? t.unreadSummary(unreadCount) : t.allCaughtUp}
            </p>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => markAll.mutate()}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-box px-2 text-sm text-amber hover:text-paper"
          >
            <CheckCheck aria-hidden className="h-4 w-4" />
            {t.readAll}
          </button>
        )}
      </header>

      {items.length === 0 ? (
        <EmptyState title={t.emptyTitle} body={t.emptyBody} />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {items.map((notification) => (
            <li key={notification.id}>
              <NotificationRow notification={notification} onOpen={() => openMessage(notification)} />
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={open !== null}
        onClose={() => setOpenId(null)}
        title={open ? headingOf(open) : ''}
        actions={
          <Button type="button" onClick={() => setOpenId(null)}>
            {t.gotIt}
          </Button>
        }
      >
        {open && (
          <>
            <p className="type-label m-0">{formatLongDate(open.createdAt)}</p>
            <NotificationPost notification={open} />
          </>
        )}
      </Sheet>
    </Screen>
  );
}

/** The post as Telegram showed it: the photo, with the text on the side the admin picked. */
function NotificationPost({ notification }: { notification: Notification }) {
  const { body, entities, photoUrl, captionAbove } = notification;
  const text = <FormattedText text={body} entities={entities} className="text-paper" />;
  return (
    <>
      {photoUrl && captionAbove && text}
      {photoUrl && <img src={photoUrl} alt="" className="block max-h-[55vh] w-full rounded-box object-contain" />}
      {(!photoUrl || !captionAbove) && text}
    </>
  );
}

function NotificationRow({ notification, onOpen }: { notification: Notification; onOpen: () => void }) {
  const t = useT().notifications;
  const headingOf = useHeadingOf();
  const unread = !notification.readAt;
  const Icon = KIND_ICON[notification.kind];

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`flex w-full items-center gap-3 rounded-box border px-3 py-3 text-left transition-colors active:bg-ash-hi ${
        unread ? 'border-ember/40 bg-ash' : 'border-[color:var(--rule)]'
      }`}
    >
      <span
        className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full ${
          unread ? 'bg-ember/15 text-ember' : 'bg-ash text-taupe'
        }`}
      >
        <Icon aria-hidden className="h-5 w-5" />
        {unread && <span aria-hidden className="absolute right-0 top-0 h-3 w-3 rounded-full border-2 border-ink bg-ember" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className={`truncate ${unread ? 'font-semibold text-paper' : 'text-paper-dim'}`}>{headingOf(notification)}</span>
          <span className="shrink-0 text-xs text-taupe">{formatTimeAgo(notification.createdAt)}</span>
        </span>
        <span className={`flex items-center gap-1.5 text-sm ${unread ? 'text-paper-dim' : 'text-taupe'}`}>
          {notification.photoUrl && <ImageIcon aria-hidden className="h-3.5 w-3.5 shrink-0" />}
          <span className="line-clamp-1">{notification.body}</span>
        </span>
        {unread && <span className="sr-only">{t.unread}</span>}
      </span>
      <ChevronRight aria-hidden className={`h-5 w-5 shrink-0 ${unread ? 'text-paper-dim' : 'text-taupe-dim'}`} />
    </button>
  );
}
