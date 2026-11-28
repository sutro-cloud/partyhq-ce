import '@fontsource-variable/fredoka';
import '@fontsource/lilita-one';
import './app.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { queryClient } from './api.ts';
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

// The browser's language loads first, so the first screen is not English for a moment.
void setLanguage(pickedLanguage() ?? browserLanguage() ?? 'en').finally(render);
