import { Button } from '@web/ui/Button.tsx';
import { ErrorNote } from '@web/ui/fields.tsx';
import { Navigate, Outlet, createBrowserRouter } from 'react-router';
import { useMe } from './api.ts';
import { Brand, Loading } from './brand.tsx';
import { useT } from './i18n/index.ts';
import { NewRoomPage } from './pages/NewRoom.tsx';
import { RoomPage } from './pages/Room.tsx';
import { RoomsPage } from './pages/Rooms.tsx';
import { Shell } from './pages/Shell.tsx';
import { SignInPage } from './pages/SignIn.tsx';

/** Every page needs a signed-in account; signed out, any address shows the sign-in page. */
function Signed() {
  const t = useT();
  const me = useMe();
  if (me.isPending) return <Loading />;
  if (me.isError) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 p-6">
        <ErrorNote error={me.error} />
        <Button onClick={() => void me.refetch()}>{t.common.tryAgain}</Button>
      </div>
    );
  }
  if (!me.data.account) return <SignInPage googleReady={me.data.googleReady} passwordAuth={me.data.passwordAuth} />;
  return (
    <Shell account={me.data.account}>
      <Outlet />
    </Shell>
  );
}

export const router = createBrowserRouter([
  {
    element: (
      <Brand>
        <Signed />
      </Brand>
    ),
    hydrateFallbackElement: <Loading />,
    children: [
      { path: '/', element: <RoomsPage /> },
      { path: '/rooms/new', element: <NewRoomPage /> },
      { path: '/rooms/:id', element: <RoomPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
