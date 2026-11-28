import { openDb } from '@playgiving/db';
import { Password, Username } from '@playgiving/shared';
import { loadConfig } from './config.ts';
import { resetPassword } from './portal/accounts.ts';

/**
 * Sets a new password for an admin account and signs it out everywhere. The password comes in NEW_PASSWORD, never as
 * an argument, so it stays out of shell history and the process list. `just set-password <username>` asks for it.
 */
const username = Username.safeParse(process.argv[2] ?? '');
const password = Password.safeParse(process.env.NEW_PASSWORD ?? '');
if (!username.success) {
  console.error('Usage: just set-password <username>');
  process.exit(1);
}
if (!password.success) {
  console.error(process.env.NEW_PASSWORD ? password.error.issues[0]?.message : 'Put the new password in NEW_PASSWORD, or use: just set-password <username>');
  process.exit(1);
}

const { db, close } = await openDb(loadConfig().dataDir);
try {
  const account = await resetPassword(db, username.data, password.data);
  console.log(`New password set for ${account.username}. Every place it was signed in is signed out.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  close();
}
