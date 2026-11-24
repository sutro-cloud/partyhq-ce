import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { publicHosts } from '../web/publicHosts.ts';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

/** The admin site wears the game's look: it imports the game's UI kit from apps/web/src as `@web`. */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, repoRoot, '');
  const server = `http://localhost:${env.ADMIN_SERVICE_PORT || 3100}`;
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@web': fileURLToPath(new URL('../web/src', import.meta.url)) },
      // The game's components resolve React from apps/web; there must be one copy of each.
      dedupe: ['react', 'react-dom', 'react-router', 'motion', '@tanstack/react-query'],
    },
    server: { port: 5174, strictPort: true, host: true, allowedHosts: publicHosts(env), proxy: { '/api': server } },
  };
});
