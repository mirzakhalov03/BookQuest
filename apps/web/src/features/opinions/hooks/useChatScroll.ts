import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Opinion } from '@bookquest/shared';

/** Closer than this counts as reading the latest messages. */
const NEAR_BOTTOM_PX = 120;

/** The first message on screen, and where it sits. */
function readAnchor() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-message]')) {
    const { top, bottom } = el.getBoundingClientRect();
    if (bottom > window.innerHeight / 4) return { id: el.dataset.message, top };
  }
  return null;
}

const distanceFromBottom = () => document.documentElement.scrollHeight - window.innerHeight - window.scrollY;

/**
 * Chat scrolling on the page itself: opens at the newest message, follows new ones only while
 * the reader is already there, and otherwise pins the message being read, whatever is added or
 * removed around it. (Scroll anchoring does this natively, but not in Safari.)
 * `messages` run oldest to newest and render with `data-message` ids.
 */
export function useChatScroll(messages: Opinion[]) {
  // Both measured on scroll, so right after a list change they still describe the moment before it.
  const fromBottom = useRef(0);
  const anchor = useRef<ReturnType<typeof readAnchor>>(null);
  const bar = useRef<HTMLDivElement>(null);
  const newestSeen = useRef<string | null>(null);
  const [isAway, setIsAway] = useState(false);
  const [unread, setUnread] = useState(0);

  const toBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior });
  }, []);

  useEffect(() => {
    const onScroll = () => {
      fromBottom.current = distanceFromBottom();
      anchor.current = readAnchor();
      const away = fromBottom.current > NEAR_BOTTOM_PX;
      setIsAway(away);
      if (!away) setUnread(0);
    };
    // Neither the keyboard nor a growing draft may cover the latest message.
    const onResize = () => {
      if (fromBottom.current <= NEAR_BOTTOM_PX) toBottom('instant');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    const barSize = new ResizeObserver(onResize);
    if (bar.current) barSize.observe(bar.current);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      barSize.disconnect();
    };
  }, [toBottom]);

  useLayoutEffect(() => {
    const before = newestSeen.current;
    const newest = messages.at(-1);
    newestSeen.current = newest?.id ?? '';

    if (before === null) {
      toBottom('instant');
      return;
    }
    // Ids sort by time, so deleting the last message isn't mistaken for a new one.
    const arrived = messages.filter((message) => message.id > before);
    const wasAtBottom = fromBottom.current <= NEAR_BOTTOM_PX;
    if (arrived.length > 0 && (wasAtBottom || newest?.isMine)) {
      toBottom();
      return;
    }
    // An edited message can change height.
    if (wasAtBottom) {
      toBottom('instant');
      return;
    }

    const pinned = anchor.current && document.querySelector(`[data-message="${anchor.current.id}"]`);
    if (pinned && anchor.current) {
      window.scrollBy({ top: pinned.getBoundingClientRect().top - anchor.current.top, behavior: 'instant' });
    }
    if (arrived.length > 0) setUnread((count) => count + arrived.length);
  }, [messages, toBottom]);

  return { bar, isAway, unread, toBottom };
}
