import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { buildApp } from './app.ts';
import { findYtDlp, ytDlpDownloader } from './games/downloads.ts';
import { ytDlpAudioDownloader } from './media/songAudio.ts';
import { loadConfig, REPO_ROOT, type Config } from './config.ts';
import { dataDirProblem } from './dataDir.ts';
import { openDb } from '@playgiving/db';
import { accountCount } from './portal/accounts.ts';

function lanUrls(port: number): string[] {
  return Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .filter((address) => address.family === 'IPv4' && !address.internal)
    .map((address) => `http://${address.address}:${port}`);
}

type WebMode = 'served' | 'missing' | 'vite';

function printBanner(config: Config, web: WebMode): void {
  const lines = ['', web === 'vite' ? `PartyHQ API is running on port ${config.port}.` : 'PartyHQ is running.'];
  if (web === 'vite') {
    lines.push('  Dev mode: open the web app at the Vite address in the "web" pane (port 5173 unless it was busy).');
  } else {
    // Behind Docker or a proxy, the address people use is CUSTOM_DOMAIN, not this machine's own.
    const urls = config.customDomain
      ? [config.customDomain]
      : config.host === '0.0.0.0' || config.host === '::'
        ? lanUrls(config.port)
        : [`http://${config.host}:${config.port}`];
    lines.push('  Open on phones and the TV:', ...urls.map((url) => `    ${url}`), `  On this computer: http://localhost:${config.port}`);
  }
  const portal = `${web === 'vite' ? 'the Vite address' : (config.customDomain ?? `http://localhost:${config.port}`)}/admin`;
  lines.push(
    accountCount(db) === 0 ? `  First time here: open ${portal} to make the admin account and add the AI keys.` : `  Admin portal (rooms, AI keys): ${portal}`,
  );
  const stale = ['OPENAI_API_KEY', 'GEMINI_API_KEY'].filter((key) => process.env[key]?.trim());
  if (stale.length)
    lines.push(`  ${stale.join(' and ')} in .env ${stale.length > 1 ? 'are' : 'is'} no longer read: add the keys in the admin portal, under AI keys.`);
  lines.push(
    ytDlp ? '  Instagram videos: downloaded so the remote can control them' : '  Instagram videos: embedded only (run "just bootstrap" to install yt-dlp)',
  );
  if (web === 'missing') lines.push('  The web app is not built. Run "just start", or "just dev" and open the Vite address.');
  console.log(lines.join('\n'));
}

const production = process.env.NODE_ENV === 'production';
const config = loadConfig();
const dataProblem = dataDirProblem(config.dataDir);
if (dataProblem) {
  console.error(dataProblem);
  process.exit(1);
}
const { db, close } = await openDb(config.dataDir);
const ytDlp = findYtDlp();
// In dev, Vite serves the web app, so a stale apps/web/dist must not shadow it on the API port.
const app = await buildApp({
  config,
  db,
  downloadVideo: ytDlp ? ytDlpDownloader(ytDlp) : null,
  downloadAudio: ytDlp ? ytDlpAudioDownloader(ytDlp) : null,
  webDist: production ? undefined : null,
});

try {
  await app.listen({ port: config.port, host: config.host });
} catch (error) {
  if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') {
    console.error(`Port ${config.port} is already in use. Change PORT in .env or stop the other program.`);
    process.exit(1);
  }
  throw error;
}

printBanner(config, !production ? 'vite' : existsSync(path.join(REPO_ROOT, 'apps/web/dist')) ? 'served' : 'missing');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    close();
    process.exit(0);
  });
}
