import '@fontsource-variable/fredoka';
import '@fontsource/lilita-one';
import './app.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { startPhoneTour } from './api/phoneTour.ts';
import { queryClient } from './api/queries.ts';
import { router } from './router.tsx';

const render = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="user">
          <RouterProvider router={router} />
        </MotionConfig>
      </QueryClientProvider>
    </StrictMode>,
  );

// Inside the TV's tour of the app, the app is shown as a guest from its first page; anywhere else this is instant.
void startPhoneTour().finally(render);
