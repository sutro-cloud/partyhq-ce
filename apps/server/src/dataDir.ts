import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Why the server can't keep its data in `dir`, or null when it can. Checked before the database opens, because SQLite's
 * own error for an unwritable folder ("unable to open database file") doesn't say what to do. The usual cause is a
 * bind-mounted folder on a NAS that belongs to another user than the container's.
 */
export function dataDirProblem(dir: string): string | null {
  const probe = path.join(dir, `.write-test-${process.pid}`);
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(probe, '');
    rmSync(probe);
    return null;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code ?? String(error);
    const uid = process.getuid?.() ?? '?';
    const gid = process.getgid?.() ?? '?';
    return [
      `PartyHQ can't write to its data folder ${dir} (${code}, running as uid ${uid}, gid ${gid}).`,
      `  In Docker the container gives ${dir} to PUID:PGID on start, so the folder on this machine refused it: a network`,
      `  share that maps root to nobody, or a read-only mount. Set PUID and PGID in .env to the folder's owner (run \`id\` as`,
      `  that user), or make the folder writable for uid ${uid}: sudo chown -R ${uid}:${gid} <the folder on this machine>`,
      "  Without Docker, check DATA_DIR and that folder's permissions.",
    ].join('\n');
  }
}
