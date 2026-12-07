import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { TabBar } from '@/components/layout/TabBar';
import { PullIndicator } from '@/components/layout/PullIndicator';
import { Toast } from '@/components/ui/Toast';
import { useKeyboardFlag } from '@/hooks/useKeyboardFlag';
import { useOverscroll } from '@/hooks/useOverscroll';

/**
 * The shell every screen sits in: atmosphere behind, content in the middle,
 * bottom navigation under it.
 *
 * Toast is mounted here because it is a single, app-wide element (spec §4) —
 * whatever screen fires one, this is where it renders, admin included:
 * `AdminLayout` nests inside this one rather than duplicating the shell.
 *
 * There is no TopBar here on purpose. The wordmark carries `quest.year`, and
 * putting it in the layout would either hardcode the year or make every route
 * — the registration title page included, which is deliberately bare — wait on
 * the quest query. Screens mount their own (spec §4).
 */
export function AppLayout() {
  const { pathname } = useLocation();
  useKeyboardFlag();
  useOverscroll();
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  // Chrome-less routes: no *participant* bottom tab bar. The admin area
  // (`AdminLayout`) renders its own bottom tab bar for its own
  // destinations, so it stays off this one rather than getting two. The
  // number reveal is the one participant screen the design never puts a tab
  // bar under — nothing should pull the eye off the number.
  // Path-gated rather than a second layout root so every chrome-less route
  // still keeps the one atmosphere and the one Toast every other route gets.
  const isChromeless =
    isAdmin ||
    pathname === '/me/welcome' ||
    // Nothing should invite a stray navigation mid-question (§6).
    pathname === '/quiz/play' ||
    pathname === '/quiz/trial/play';

  return (
    <div className="relative flex min-h-dvh flex-col">
      {/* New screens open at their headline; back/forward return to where the reader was. */}
      <ScrollRestoration />
      <Atmosphere />
      <ChromeGuard />

      {/* Below the tab bar's z-index, so a sticky bar is never painted over by
          the screen scrolling under it. Top padding clears Telegram's
          fullscreen buttons and the notch, once, for every screen. */}
      <main className="relative z-[1] flex flex-1 flex-col pt-[var(--safe-t)]">
        {/* Keyed on the path so the enter animation restarts on every
            navigation — a class alone would only ever run once. Admin
            stretches inside `AdminLayout`, minus its in-flow tab bar. */}
        <div key={pathname} className={`view flex flex-1 flex-col ${isAdmin ? '' : 'stretch'}`}>
          <Outlet />
        </div>
      </main>

      {!isChromeless && <TabBar />}
      <PullIndicator />
      <Toast />
    </div>
  );
}

/** A solid band under Telegram's floating buttons so content scrolls beneath it, not into them. Zero-height on the web. */
function ChromeGuard() {
  return <div aria-hidden className="chrome-guard" />;
}

/**
 * Three fixed layers — ruling, wash, grain — behind everything (`shell.css`).
 * Decorative in full: nothing here is content, so the whole stack is hidden
 * from assistive tech at the root rather than layer by layer.
 */
function Atmosphere() {
  return (
    <div aria-hidden className="atmos">
      <div className="atmos__rules" />
      <div className="atmos__wash" />
      <div className="atmos__grain" />
    </div>
  );
}
