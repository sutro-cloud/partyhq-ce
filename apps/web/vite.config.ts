import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { precompress } from './precompress.ts';
import { publicHosts } from './publicHosts.ts';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, repoRoot, '');
  const server = env.PLAYGIVING_SERVER || `http://localhost:${env.PORT || 8022}`;
  return {
    plugins: [react(), tailwindcss(), precompress()],
    server: {
      host: true,
      allowedHosts: publicHosts(env),
      proxy: {
        '/api': server,
        '/uploads': server,
        '/socket.io': { target: server, ws: true },
      },
    },
  };
});
