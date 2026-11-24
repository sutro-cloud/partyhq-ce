import { openDb } from '@playgiving/db';
import { buildAdminApp } from './app.ts';
import { loadAdminConfig } from './config.ts';

const production = process.env.NODE_ENV === 'production';
const config = loadAdminConfig(production);
const { db, close } = await openDb(config.dataDir, { waitForGame: true });
const app = await buildAdminApp({ config, db, webDist: production ? undefined : null });

try {
  await app.listen({ port: config.port, host: config.host });
} catch (error) {
  if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') {
    console.error(`Port ${config.port} is already in use. Change ADMIN_SERVICE_PORT in .env or stop the other program.`);
    process.exit(1);
  }
  throw error;
}

const lines = ['', production ? `PlayGiving admin is running at ${config.serviceUrl}` : `PlayGiving admin API is running on port ${config.port}.`];
if (!production) lines.push(`  Dev mode: open the admin site at ${config.serviceUrl} (the "admin-web" pane).`);
lines.push(
  config.google
    ? `  Google sign-in: on. Redirect URI: ${config.serviceUrl}/api/auth/google/callback`
    : '  Google sign-in: off. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (see docs/google-oauth.md).',
  `  Email and password sign-in: ${config.passwordAuth ? 'on (ADMIN_PASSWORD_AUTH=false turns it off)' : 'off'}`,
);
lines.push(config.allowedEmails.length === 0 ? '  Anyone can make an account. List emails in ADMIN_ALLOWED_EMAILS to limit who can.' : `  Sign-in is limited to: ${config.allowedEmails.join(', ')}`);
console.log(lines.join('\n'));

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    close();
    process.exit(0);
  });
}
