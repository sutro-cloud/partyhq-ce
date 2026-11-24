import { openDb } from '@playgiving/db';
import { Email, Password } from '@playgiving/shared';
import { resetPassword } from './accounts.ts';
import { loadAdminConfig } from './config.ts';

/**
 * Sets a new password for an email-and-password account and signs it out everywhere. The password
 * comes in NEW_PASSWORD, never as an argument, so it stays out of shell history and the process
 * list. `just set-password <email>` asks for it.
 */
const emailArg = process.argv[2];
const email = Email.safeParse(emailArg ?? '');
const password = Password.safeParse(process.env.NEW_PASSWORD ?? '');
if (!email.success) {
  console.error('Usage: just set-password <email>');
  process.exit(1);
}
if (!password.success) {
  console.error(process.env.NEW_PASSWORD ? password.error.issues[0]?.message : 'Put the new password in NEW_PASSWORD, or use: just set-password <email>');
  process.exit(1);
}

const config = loadAdminConfig(false);
const { db, close } = await openDb(config.dataDir, { waitForGame: true });
try {
  const account = await resetPassword(db, email.data, password.data);
  console.log(`New password set for ${account.email}. Every place it was signed in is signed out.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  close();
}
