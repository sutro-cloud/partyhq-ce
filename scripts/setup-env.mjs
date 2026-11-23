#!/usr/bin/env node
// Creates or updates .env from .env.example. Safe to run again: it keeps what you already set.
// Flags: --reconfigure asks every question again, --yes accepts defaults without asking.
import { randomInt } from 'node:crypto';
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

/** Reads a line without echoing it, so API keys stay out of the terminal scrollback. */
function askSecret(question, hasExisting) {
  const hint = hasExisting ? dim(' [press Enter to keep the current key]') : '';
  stdout.write(`${question}${hint}: `);
  return new Promise((resolve) => {
    let value = '';
    const finish = () => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
      resolve(value.trim());
    };
    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') return finish();
        if (char === '\u0003') {
          stdin.setRawMode(false);
          stdout.write('\n');
          process.exit(130);
        }
        if (char === '\u007f' || char === '\b') {
          if (value) {
            value = value.slice(0, -1);
            stdout.write('\b \b');
          }
        } else if (char >= ' ') {
          value += char;
          stdout.write('*');
        }
      }
    };
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function choose(question, options, fallbackKey) {
  stdout.write(`${question}\n`);
  options.forEach((option, i) => stdout.write(`  ${bold(String(i + 1))}) ${option.label}\n`));
  const fallbackIndex = String(options.findIndex((o) => o.key === fallbackKey) + 1);
  for (;;) {
    const answer = await ask('Pick a number', fallbackIndex);
    const option = options[Number(answer) - 1];
    if (option) return option.key;
    stdout.write(yellow(`Type a number from 1 to ${options.length}.\n`));
  }
}

const portIsFree = (port) =>
  new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => server.close(() => resolve(true)));
    server.listen(port, '0.0.0.0');
  });

/** A busy port is fine when the thing holding it is PlayGiving itself. */
async function isPlayGiving(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(800) });
    const body = await response.json();
    return body?.ok === true && 'aiAvatars' in body;
  } catch {
    return false;
  }
}

async function freePortFrom(start) {
  for (let port = start; port < start + 50; port++) if (await portIsFree(port)) return port;
  return start;
}

const isPin = (value) => /^\d{4,6}$/.test(value);

const template = readFileSync(exampleUrl, 'utf8');
const firstRun = !existsSync(envUrl);
const current = firstRun ? new Map() : parseEnv(readFileSync(envUrl, 'utf8'));
const defaults = parseEnv(template);
const value = (key) => current.get(key) || defaults.get(key) || '';
const answers = new Map();
const askAll = firstRun || flags.has('--reconfigure');

stdout.write(`\n${bold(firstRun ? 'Creating your .env' : 'Checking your .env')}\n`);

if (askAll && interactive) {
  answers.set('ADMIN_USERNAME', (await ask('Host username', value('ADMIN_USERNAME') || 'host')).toLowerCase());
  answers.set('ADMIN_NAME', await ask('Host display name', value('ADMIN_NAME') || 'Host'));
}

let pin = value('ADMIN_PIN');
if (!isPin(pin) || (askAll && interactive)) {
  if (interactive) {
    for (;;) {
      pin = await ask('Host PIN, 4 to 6 digits', isPin(pin) ? pin : '');
      if (isPin(pin)) break;
      stdout.write(yellow('The PIN must be 4 to 6 digits.\n'));
    }
  } else if (!isPin(pin)) {
    pin = String(randomInt(0, 10_000)).padStart(4, '0');
    stdout.write(`Generated a host PIN: ${bold(pin)}\n`);
  }
}
answers.set('ADMIN_PIN', pin);

let port = Number(value('PORT')) || 3000;
if (!(await portIsFree(port)) && !(await isPlayGiving(port))) {
  const free = await freePortFrom(port + 1);
  stdout.write(yellow(`Port ${port} is already used by another program.\n`));
  port = interactive ? Number(await ask('Port for PlayGiving', String(free))) || free : free;
  if (!interactive) stdout.write(`Using port ${bold(String(port))} instead.\n`);
} else if (askAll && interactive) {
  port = Number(await ask('Port for PlayGiving', String(port))) || port;
}
answers.set('PORT', String(port));

if (askAll && interactive) {
  const configured = value('AVATAR_PROVIDER') || (value('OPENAI_API_KEY') ? 'openai' : value('GEMINI_API_KEY') ? 'gemini' : 'none');
  const provider = await choose('\nAI avatars turn each player photo into a cartoon:', [
    { key: 'openai', label: `OpenAI ${dim('(needs OPENAI_API_KEY)')}` },
    { key: 'gemini', label: `Google Gemini ${dim('(needs GEMINI_API_KEY)')}` },
    { key: 'none', label: `Skip for now ${dim('(upload finished avatars by hand)')}` },
  ], configured);
  const hasKey = Boolean(value('OPENAI_API_KEY') || value('GEMINI_API_KEY'));
  answers.set('AVATAR_PROVIDER', provider !== 'none' ? provider : hasKey ? 'none' : '');
  const keyName = { openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY' }[provider];
  if (keyName) {
    const key = await askSecret(`Paste your ${keyName}`, Boolean(current.get(keyName)));
    answers.set(keyName, key || current.get(keyName) || '');
    if (!answers.get(keyName)) stdout.write(yellow(`No key entered. Add ${keyName} to .env later to turn on AI avatars.\n`));
  }
}

const merged = new Map([...current, ...answers]);
const written = new Set();
const lines = template.split('\n').map((line) => {
  const match = /^([A-Za-z_][A-Za-z0-9_]*)=/.exec(line);
  if (!match) return line;
  const key = match[1];
  written.add(key);
  return merged.has(key) ? `${key}=${formatValue(merged.get(key))}` : line;
});
const extras = [...current.keys()].filter((key) => !written.has(key));
if (extras.length) lines.push('', '# Kept from your previous .env', ...extras.map((key) => `${key}=${formatValue(current.get(key))}`));

const next = `${lines.join('\n').trimEnd()}\n`;
const previous = firstRun ? null : readFileSync(envUrl, 'utf8');
if (next !== previous) {
  writeFileSync(envUrl, next, { mode: 0o600 });
  chmodSync(envUrl, 0o600);
}

const provider = merged.get('AVATAR_PROVIDER') || (merged.get('OPENAI_API_KEY') ? 'openai' : merged.get('GEMINI_API_KEY') ? 'gemini' : '');
stdout.write(`${green('✔')} .env ${next === previous ? 'is up to date' : firstRun ? 'created' : 'updated'}`);
stdout.write(dim(` (host ${merged.get('ADMIN_USERNAME') || 'host'}, port ${port}, AI avatars ${provider || 'off'})\n`));
if (!askAll) stdout.write(dim('Run `just env` to change these answers.\n'));
