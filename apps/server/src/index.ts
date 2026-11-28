import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { buildApp } from './app.ts';
import { createAvatarProvider, createLogoDrawer } from './avatar/providers.ts';
import { findYtDlp, ytDlpDownloader } from './games/downloads.ts';
import { ytDlpAudioDownloader } from './media/songAudio.ts';
import { openAiTranslator } from './translation/translator.ts';
import { openAiSpeaker } from './media/speech.ts';
import { omniMaker } from './superCelebrations/omni.ts';
import { loadConfig, REPO_ROOT, type Config } from './config.ts';
import { openDb } from '@playgiving/db';

function lanUrls(port: number): string[] {
  return Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .filter((address) => address.family === 'IPv4' && !address.internal)
    .map((address) => `http://${address.address}:${port}`);
}

type WebMode = 'served' | 'missing' | 'vite';

function printBanner(config: Config, web: WebMode): void {
  const lines = ['', web === 'vite' ? `PlayGiving API is running on port ${config.port}.` : 'PlayGiving is running.'];
  if (web === 'vite') {
    lines.push('  Dev mode: open the web app at the Vite address in the "web" pane (port 5173 unless it was busy).');
  } else {
    // Behind Docker or a proxy, the address people use is PLAY_URL, not this machine's own.
    const published = process.env.PLAY_URL?.trim();
    const urls = published ? [published] : config.host === '0.0.0.0' || config.host === '::' ? lanUrls(config.port) : [`http://${config.host}:${config.port}`];
    lines.push('  Open on phones and the TV:', ...urls.map((url) => `    ${url}`), `  On this computer: http://localhost:${config.port}`);
  }
  lines.push(
    config.avatar.provider ? `  AI avatars: ${config.avatar.provider}` : '  AI avatars: off (add OPENAI_API_KEY or GEMINI_API_KEY to .env, or upload avatar images by hand)',
  );
  lines.push(
    config.video.apiKey
      ? `  Super celebrations: ${config.video.model}, ${config.video.concurrency} at a time`
      : '  Super celebrations: off (add GEMINI_API_KEY, a Google AI Studio key, to .env)',
  );
  lines.push(ytDlp ? '  Instagram videos: downloaded so the remote can control them' : '  Instagram videos: embedded only (run "just bootstrap" to install yt-dlp)');
  if (web === 'missing') lines.push('  The web app is not built. Run "just start", or "just dev" and open the Vite address.');
  console.log(lines.join('\n'));
}

const production = process.env.NODE_ENV === 'production';
const config = loadConfig();
const { db, close } = await openDb(config.dataDir);
const ytDlp = findYtDlp();
// In dev, Vite serves the web app, so a stale apps/web/dist must not shadow it on the API port.
const app = await buildApp({
  config,
  db,
  avatarProvider: createAvatarProvider(config),
  drawLogo: createLogoDrawer(config),
  downloadVideo: ytDlp ? ytDlpDownloader(ytDlp) : null,
  downloadAudio: ytDlp ? ytDlpAudioDownloader(ytDlp) : null,
  speak: config.speech.apiKey ? openAiSpeaker({ ...config.speech, apiKey: config.speech.apiKey }) : null,
  makeVideo: config.video.apiKey ? omniMaker({ apiKey: config.video.apiKey, model: config.video.model }) : null,
  translate: config.translation.apiKey ? openAiTranslator({ apiKey: config.translation.apiKey, model: config.translation.model }) : null,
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
