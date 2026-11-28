#!/usr/bin/env node
// Creates or updates .env from .env.example. Safe to run again: it keeps what you already set.
// Flags: --reconfigure asks every question again, --yes accepts defaults without asking.
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline/promises';

const envUrl = new URL('../.env', import.meta.url);
const exampleUrl = new URL('../.env.example', import.meta.url);
const flags = new Set(process.argv.slice(2));
const interactive = stdin.isTTY && !flags.has('--yes');
const color = (code) => (text) => (stdout.isTTY ? `\x1b[${code}m${text}\x1b[0m` : text);
const bold = color(1);
const dim = color(2);
const green = color(32);
const yellow = color(33);

function parseEnv(text) {
  const values = new Map();
  for (const line of text.split('\n')) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line);
    if (!match) continue;
    let value = match[2].trim();
    if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1).replace(/\\"/g, '"');
    values.set(match[1], value);
  }
  return values;
}

const formatValue = (value) => (/[\s#"'=]/.test(value) ? `"${value.replace(/"/g, '\\"')}"` : value);

async function ask(question, fallback = '') {
  const rl = createInterface({ input: stdin, output: stdout });
  const hint = fallback ? dim(` [${fallback}]`) : '';
  const answer = (await rl.question(`${question}${hint}: `)).trim();
  rl.close();
  return answer || fallback;
}

const portIsFree = (port) =>
  new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => server.close(() => resolve(true)));
    server.listen(port, '0.0.0.0');
  });

/** A busy port is fine when the thing holding it is Party HQ itself. */
async function isPartyHq(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(800) });
    const body = await response.json();
    return body?.ok === true && 'ai' in body;
  } catch {
    return false;
  }
}

async function freePortFrom(start) {
  for (let port = start; port < start + 50; port++) if (await portIsFree(port)) return port;
  return start;
}

const template = readFileSync(exampleUrl, 'utf8');
const firstRun = !existsSync(envUrl);
const current = firstRun ? new Map() : parseEnv(readFileSync(envUrl, 'utf8'));
const defaults = parseEnv(template);
const value = (key) => current.get(key) || defaults.get(key) || '';
const answers = new Map();
const askAll = firstRun || flags.has('--reconfigure');

stdout.write(`\n${bold(firstRun ? 'Creating your .env' : 'Checking your .env')}\n`);

let port = Number(value('PORT')) || 3000;
if (!(await portIsFree(port)) && !(await isPartyHq(port))) {
  const free = await freePortFrom(port + 1);
  stdout.write(yellow(`Port ${port} is already used by another program.\n`));
  port = interactive ? Number(await ask('Port for Party HQ', String(free))) || free : free;
  if (!interactive) stdout.write(`Using port ${bold(String(port))} instead.\n`);
} else if (askAll && interactive) {
  port = Number(await ask('Port for Party HQ', String(port))) || port;
}
answers.set('PORT', String(port));

// Settings older versions read. PLAY_URL is CUSTOM_DOMAIN now; the rest are listed at the end as unused, values kept, since AI keys and
// models live in the admin portal and the admin account is made by the app's setup wizard.
const RETIRED = /^(PLAY_URL|ADMIN_SERVICE_URL|ADMIN_SERVICE_PORT|ADMIN_USERNAME|ADMIN_NAME|ADMIN_PIN|ADMIN_PASSWORD_AUTH|ADMIN_ALLOWED_EMAILS|GOOGLE_CLIENT_ID|GOOGLE_CLIENT_SECRET|AVATAR_PROVIDER|OPENAI_API_KEY|GEMINI_API_KEY|OPENAI_IMAGE_MODEL|GEMINI_IMAGE_MODEL|OPENAI_SPEECH_MODEL|OPENAI_SPEECH_VOICE|OPENAI_TRANSLATION_MODEL|VIDEO_MODEL)$/;
if (current.get('PLAY_URL') && !current.get('CUSTOM_DOMAIN')) answers.set('CUSTOM_DOMAIN', current.get('PLAY_URL'));

const merged = new Map([...current, ...answers]);
const written = new Set();
const lines = template.split('\n').map((line) => {
  const match = /^([A-Za-z_][A-Za-z0-9_]*)=/.exec(line);
  if (!match) return line;
  const key = match[1];
  written.add(key);
  return merged.has(key) ? `${key}=${formatValue(merged.get(key))}` : line;
});
const extras = [...current.keys()].filter((key) => !written.has(key) && !RETIRED.test(key));
if (extras.length) lines.push('', '# Kept from your previous .env', ...extras.map((key) => `${key}=${formatValue(current.get(key))}`));
const retired = [...current.keys()].filter((key) => RETIRED.test(key) && current.get(key));
if (retired.length) {
  lines.push('', '# No longer read: AI keys and models are set in the admin portal (/admin, AI keys). Delete these once you have.');
  lines.push(...retired.map((key) => `${key}=${formatValue(current.get(key))}`));
}

const next = `${lines.join('\n').trimEnd()}\n`;
const previous = firstRun ? null : readFileSync(envUrl, 'utf8');
if (next !== previous) {
  writeFileSync(envUrl, next, { mode: 0o600 });
  chmodSync(envUrl, 0o600);
}

stdout.write(`${green('✔')} .env ${next === previous ? 'is up to date' : firstRun ? 'created' : 'updated'}`);
stdout.write(dim(` (port ${port})\n`));
stdout.write(dim('AI keys go in the admin portal: open /admin once the app runs.\n'));
if (!askAll) stdout.write(dim('Run `just env` to change these answers.\n'));
