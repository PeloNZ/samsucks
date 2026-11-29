#!/usr/bin/env node
// Read-only GET against a Plex server (or plex.tv) to check real responses.
// Usage: node call.mjs <path> [key=value ...] [--url <base>] [--max <n>] [--raw]
// --raw keeps every array item; token fields stay redacted. Reads PLEX_SERVER_URL (base URL) and PLEX_TOKEN from the environment,
// then from the repo's .env when present. Variables already set win. Never prints the token.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = join(root, '..', '..', '..', '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const args = process.argv.slice(2);

function take(flag) {
  const i = args.indexOf(flag);
  return i === -1 ? undefined : args.splice(i, 2)[1];
}
function fail(message, code = 1) {
  console.error(`call: ${scrub(message)}`);
  process.exit(code);
}

const token = process.env.PLEX_TOKEN ?? '';
function scrub(text) {
  return token ? String(text).split(token).join('[token]') : String(text);
}

const method = take('--method');
if (method && method.toUpperCase() !== 'GET') fail(`only GET is allowed, not ${method.toUpperCase()}`, 2);
const base = (take('--url') ?? process.env.PLEX_SERVER_URL ?? '').replace(/\/+$/, '');
const rawIndex = args.indexOf('--raw');
const raw = rawIndex !== -1 && args.splice(rawIndex, 1).length === 1;
const maxArg = take('--max');
const max = raw ? Number.POSITIVE_INFINITY : Number(maxArg ?? 3);

const [path, ...pairs] = args;
if (!path?.startsWith('/')) fail('Usage: node call.mjs </path> [key=value ...] [--url <base>] [--max <n>] [--raw]', 2);
if (!base) fail('set PLEX_SERVER_URL or pass --url (for example http://192.168.1.10:32400)', 2);
if (!/^https?:\/\//.test(base)) fail('the base URL must start with http:// or https://', 2);

const url = new URL(base + path);
for (const pair of pairs) {
  const eq = pair.indexOf('=');
  if (eq < 1) fail(`bad parameter "${pair}"; use key=value`, 2);
  url.searchParams.append(pair.slice(0, eq), pair.slice(eq + 1));
}

// A fixed client ID keeps this tool as one device in the Plex account's device list.
const cache = join(root, '.cache');
let clientId;
try {
  clientId = readFileSync(join(cache, 'client-id'), 'utf8').trim();
} catch {
  clientId = randomUUID();
  mkdirSync(cache, { recursive: true });
  writeFileSync(join(cache, 'client-id'), clientId);
}

const headers = {
  Accept: 'application/json',
  'X-Plex-Product': 'plex-api-skill',
  'X-Plex-Version': '1',
  'X-Plex-Client-Identifier': clientId,
  'X-Plex-Platform': 'Node',
  'X-Plex-Device-Name': 'plex-api-skill',
};
if (token) headers['X-Plex-Token'] = token;

const SECRET_KEY = /token|pin$/i;
function shrink(value) {
  if (Array.isArray(value)) {
    const kept = value.slice(0, max).map(shrink);
    if (value.length > max) kept.push(`… ${value.length - max} more`);
    return kept;
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, SECRET_KEY.test(k) && typeof v === 'string' ? '[redacted]' : shrink(v)]),
    );
  }
  return value;
}

let res;
try {
  res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
} catch (e) {
  fail(`request to ${url.origin}${url.pathname} failed: ${e.cause?.code ?? e.message}`);
}
const text = await res.text();
console.error(`${res.status} ${res.statusText} ${url.pathname} (${res.headers.get('content-type') ?? 'no content-type'})`);

let body;
try {
  body = JSON.parse(text);
} catch {
  console.log(scrub(text.slice(0, 2000)));
  process.exit(res.ok ? 0 : 1);
}
console.log(scrub(JSON.stringify(shrink(body), null, 2)));
process.exit(res.ok ? 0 : 1);
