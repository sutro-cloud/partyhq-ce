import { chmodSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { dataDirProblem } from './dataDir.ts';

const made: string[] = [];
const scratch = () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'partyhq-datadir-'));
  made.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of made.splice(0)) {
    chmodSync(dir, 0o700);
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('the data folder check', () => {
  it('accepts a writable folder and leaves nothing behind', () => {
    const dir = scratch();
    expect(dataDirProblem(dir)).toBeNull();
    expect(readdirSync(dir)).toEqual([]);
  });

  it('creates a folder that does not exist yet', () => {
    const dir = path.join(scratch(), 'data');
    expect(dataDirProblem(dir)).toBeNull();
    expect(existsSync(dir)).toBe(true);
  });

  // Root writes through any permission, so the refusal can only be seen as another user.
  it.skipIf(process.getuid?.() === 0)('explains how to fix a folder this user cannot write to', () => {
    const dir = scratch();
    chmodSync(dir, 0o500);
    const problem = dataDirProblem(dir);
    expect(problem).toContain(`can't write to its data folder ${dir}`);
    expect(problem).toContain(`sudo chown -R ${process.getuid?.()}:${process.getgid?.()}`);
    expect(problem).toContain('PUID and PGID');
  });
});
