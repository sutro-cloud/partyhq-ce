import { useEffect } from 'react';
import { Navigate, Outlet, ScrollRestoration, createBrowserRouter, useLocation } from 'react-router';
import { connectLive, disconnectLive } from './api/live.ts';
import { useHealth, useMe } from './api/queries.ts';
import { useLanguageSync, useT } from './i18n/index.ts';
import { AdminLayout } from './pages/host/AdminLayout.tsx';
import { CelebratePage } from './pages/Celebrate.tsx';
import { GameDetailPage, GamesPage } from './pages/Games.tsx';
import { HomePage } from './pages/Home.tsx';
import { LaunchPage } from './pages/Launch.tsx';
import { LeaderboardPage } from './pages/Leaderboard.tsx';
import { LoginPage } from './pages/Login.tsx';
import { PhoneShell } from './pages/PhoneShell.tsx';
import { TvPage } from './pages/Tv.tsx';
import { Backdrop } from './ui/Backdrop.tsx';
import { Button } from './ui/Button.tsx';
import { ErrorNote } from './ui/fields.tsx';
import { Loading } from './ui/misc.tsx';
import { useApplyTheme } from './ui/looks.ts';
import { useThemeLook } from './ui/theme.ts';
import { useHomeScreen } from './ui/homeScreen.ts';

function Root() {
  useLanguageSync();
  const look = useThemeLook();
  useApplyTheme(look);
  useHomeScreen();
  // A fresh install has no admin yet: the setup wizard comes before anything else.
  if (useHealth().data?.needsSetup) return <Navigate to="/admin" replace />;
  return (
    <>
      <Backdrop look={look} />
      <Outlet />
      {/* A new page (a tab, a link) opens at its top; Back returns to where you were. */}
      <ScrollRestoration />
    </>
  );
}

/** Everything behind login. Owns the socket: it opens once a session exists and closes on logout. */
function Session() {
  const t = useT();
  const me = useMe();
  const location = useLocation();
  const playerId = me.data?.id;

  useEffect(() => {
    if (!playerId) return;
    connectLive();
    return disconnectLive;
  }, [playerId]);

  if (me.isPending) return <Loading />;
  if (me.isError) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 p-6">
        <ErrorNote error={me.error} />
        <Button onClick={() => void me.refetch()}>{t.common.tryAgain}</Button>
      </div>
    );
  }
  if (!me.data) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

function AdminOnly() {
  const me = useMe();
  return me.data?.role === 'admin' ? <AdminLayout /> : <Navigate to="/" replace />;
}

type AdminPages = typeof import('./pages/host/index.ts');

/** Host pages (and their drag-and-drop code) are one chunk that guests' phones never download. */
const adminPage = (name: keyof AdminPages) => async () => ({ Component: (await import('./pages/host/index.ts'))[name] });

export const router = createBrowserRouter([
  // The admin portal is its own chunk, outside the game's session, theme, and cache.
  { path: '/admin/*', lazy: async () => ({ Component: (await import('./pages/portal/Portal.tsx')).Portal }), hydrateFallbackElement: <Loading /> },
  {
    element: <Root />,
    hydrateFallbackElement: <Loading />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/launch', element: <LaunchPage /> },
      {
        element: <Session />,
        children: [
          { path: '/tv', element: <TvPage /> },
          {
            element: <PhoneShell />,
            children: [
              { path: '/', element: <HomePage /> },
              { path: '/games', element: <GamesPage /> },
              { path: '/games/:id', element: <GameDetailPage /> },
              { path: '/leaderboard', element: <LeaderboardPage /> },
              { path: '/celebrate', element: <CelebratePage /> },
              {
                path: '/host',
                element: <AdminOnly />,
                children: [
                  { index: true, lazy: adminPage('RemotePage') },
                  { path: 'players', lazy: adminPage('PlayersPage') },
                  { path: 'teams', lazy: adminPage('TeamsPage') },
                  { path: 'games', lazy: adminPage('AdminGamesPage') },
                  { path: 'games/library', lazy: adminPage('GameLibraryPage') },
                  { path: 'games/:id', lazy: adminPage('GameEditorPage') },
                  { path: 'settings', lazy: adminPage('SettingsPage') },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
