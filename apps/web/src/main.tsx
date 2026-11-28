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
import { browserLanguage, pickedLanguage, setLanguage } from './i18n/index.ts';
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
// The device's language loads first, so the first screen is not English for a moment.
const firstLanguage = pickedLanguage() ?? browserLanguage();
void Promise.all([startPhoneTour(), firstLanguage && setLanguage(firstLanguage)]).finally(render);
