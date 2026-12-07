import type { ComponentType } from 'react';
import { Navigate, createBrowserRouter } from 'react-router';
import { AppLayout } from '@/layouts/AppLayout';
import { LoadingState } from '@/components/feedback/LoadingState';
import { NotFoundScreen } from '@/components/feedback/NotFoundScreen';
import { HomePage } from '@/features/home/HomePage';
import { SuccessScreen } from '@/features/registration/SuccessScreen';
import { BookPage } from '@/features/book/BookPage';
import { PrizesPage } from '@/features/prizes/PrizesPage';
import { QuestEditionPage } from '@/features/prizes/QuestEditionPage';
import { ResultsPage } from '@/features/results/ResultsPage';
import { QuizPage } from '@/features/quiz/QuizPage';
import { QuizReviewPage } from '@/features/quiz/QuizReviewPage';
import { QuizPlayPage } from '@/features/quiz/QuizPlayPage';
import { QuizTrialPage } from '@/features/quiz/QuizTrialPage';
import { TrialSource } from '@/features/quiz/lib/quizSource';
import { OpinionsPage } from '@/features/opinions/OpinionsPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { ProfilePage } from '@/features/profile/ProfilePage';
import { VerifyPage } from '@/features/verify/VerifyPage';
import { RequireAdmin, RequireAuth } from '@/lib/auth/guards';
import { RouteErrorBoundary } from './RouteErrorBoundary';
import { useT } from '@/i18n';

type AdminScreens = typeof import('@/features/admin/screens');

// Every admin route loads the same module, so the whole area is one chunk fetched on first visit.
const adminScreen = (name: keyof AdminScreens) => ({
  lazy: async () => ({ Component: (await import('@/features/admin/screens'))[name] as ComponentType })
});

function AdminFallback() {
  const t = useT();
  return <LoadingState label={t.nav.openingAdmin} />;
}

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    // On the root, so every screen below, including future ones, gets it for free.
    errorElement: <RouteErrorBoundary />,
    // Shown while a lazy route loads on a cold open of /admin.
    hydrateFallbackElement: <AdminFallback />,
    children: [
      // Public.
      { path: '/', element: <HomePage /> },
      // `/me` owns joining now; old links and bookmarks land there.
      { path: '/register', element: <Navigate to="/me" replace /> },

      { path: '/book', element: <BookPage /> },
      { path: '/prizes', element: <PrizesPage /> },
      // The archive moved into `/prizes`; old links land there. Single editions keep their URL.
      { path: '/quests', element: <Navigate to="/prizes" replace /> },
      { path: '/quests/:edition', element: <QuestEditionPage /> },

      // The overview is public (signed-out readers get the countdown); playing needs a session.
      {
        path: '/quiz',
        children: [
          { index: true, element: <QuizPage /> },
          {
            element: <RequireAuth />,
            children: [
              { path: 'play', element: <QuizPlayPage /> },
              { path: 'review', element: <QuizReviewPage /> }
            ]
          },
          // Here, not under /admin: the same screens in the same participant shell.
          {
            path: 'trial',
            element: <RequireAdmin />,
            children: [
              {
                element: <TrialSource />,
                children: [
                  { index: true, element: <QuizTrialPage /> },
                  { path: 'play', element: <QuizPlayPage /> },
                  { path: 'review', element: <QuizReviewPage /> }
                ]
              }
            ]
          }
        ]
      },
      { path: '/results', element: <ResultsPage /> },
      // Public to read; the composer asks for a session.
      { path: '/feedback', element: <OpinionsPage /> },
      // What the QR code on a printed certificate opens: public, no session, works outside Telegram.
      { path: '/verify', element: <VerifyPage /> },
      { path: '/verify/:code', element: <VerifyPage /> },

      // Session-only: children inherit the guard by position.
      {
        path: '/me',
        element: <RequireAuth />,
        children: [
          { index: true, element: <ProfilePage /> },
          { path: 'welcome', element: <SuccessScreen /> }
        ]
      },

      // Always someone's own, so guarded like `/me`.
      {
        path: '/notifications',
        element: <RequireAuth />,
        children: [{ index: true, element: <NotificationsPage /> }]
      },

      // Admin: inherits the guard (UX only; the API enforces) and the shell by position. The guard stays eager.
      {
        path: '/admin',
        element: <RequireAdmin />,
        children: [
          {
            ...adminScreen('AdminLayout'),
            children: [
              { index: true, ...adminScreen('DashboardPage') },
              { path: 'participants', ...adminScreen('ParticipantsPage') },
              { path: 'quest', ...adminScreen('QuestEditorPage') },
              { path: 'quest/new', ...adminScreen('NewEditionPage') },
              { path: 'quizzes', ...adminScreen('QuizzesPage') },
              // Before `:id`, or "live" would load as a quiz id.
              { path: 'quizzes/live', ...adminScreen('QuizLivePage') },
              { path: 'quizzes/:id', ...adminScreen('QuizEditorPage') },
              { path: 'quizzes/:id/preview', ...adminScreen('QuizPreviewPage') },
              { path: 'results', ...adminScreen('ResultsInspectionPage') },
              { path: 'certificates', ...adminScreen('CertificatesPage') },
              { path: 'broadcast', ...adminScreen('BroadcastPage') },
              { path: 'messages', ...adminScreen('MessagesPage') }
            ]
          }
        ]
      },

      // The URL first asked for; the page lives under /admin for the guard and the admin chunk.
      { path: '/all-usermessages', element: <Navigate to="/admin/messages" replace /> },

      // Without it a typo raises an ErrorResponse and reads as a network failure.
      { path: '*', element: <NotFoundScreen /> }
    ]
  }
]);
