import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { browserLanguage, pickedLanguage, setLanguage, useT } from '../../i18n/index.ts';
import { Button } from '../../ui/Button.tsx';
import { ErrorNote } from '../../ui/fields.tsx';
import { AiKeysPage } from './AiKeys.tsx';
import { queryClient, useMe } from './api.ts';
import { Brand, Loading } from './brand.tsx';
import { NewRoomPage } from './NewRoom.tsx';
import { RoomPage } from './Room.tsx';
import { RoomsPage } from './Rooms.tsx';
import { SetupPage } from './Setup.tsx';
import { Shell } from './Shell.tsx';
import { SignInPage } from './SignIn.tsx';

/** A fresh install shows the setup wizard; signed out, every address shows sign-in; signed in, the portal's pages. */
function Pages() {
  const t = useT();
  const me = useMe();
  if (me.isPending) return <Loading />;
  if (me.isError) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 p-6">
        <ErrorNote error={me.error} />
        <Button onClick={() => void me.refetch()}>{t.portal.common.tryAgain}</Button>
      </div>
    );
  }
  if (me.data.needsSetup) return <SetupPage />;
  if (!me.data.account) return <SignInPage signUpOpen={me.data.signUpOpen} />;
  return (
    <Shell account={me.data.account}>
      <Routes>
        <Route index element={<RoomsPage />} />
        <Route path="rooms/new" element={<NewRoomPage />} />
        <Route path="rooms/:id" element={<RoomPage />} />
        <Route path="ai" element={<AiKeysPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Shell>
  );
}

/**
 * The admin portal at `/admin`: setup, sign-in, rooms, and AI keys. It wears the game's own look rather than a
 * room's, keeps its own query cache, and speaks the language picked on this device.
 */
export function Portal() {
  useEffect(() => {
    void setLanguage(pickedLanguage() ?? browserLanguage() ?? 'en');
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <Brand>
        <Pages />
      </Brand>
    </QueryClientProvider>
  );
}
