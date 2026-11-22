#!/usr/bin/env node
// Downloads the Plex Media Server docs page and saves the OpenAPI spec that Redoc embeds in it.
// Usage: node fetch-spec.mjs [--url <page>] [--html <saved page>]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const pageUrl = opt('--url') ?? 'https://developer.plex.tv/pms/';
const htmlFile = opt('--html');

function fail(message) {
  console.error(`fetch-spec: ${message}`);
  process.exit(1);
}

let html;
if (htmlFile) {
  html = readFileSync(htmlFile, 'utf8');
} else {
  const res = await fetch(pageUrl);
  if (!res.ok) fail(`HTTP ${res.status} from ${pageUrl}`);
  html = await res.text();
}

const marker = '__redoc_state = ';
const start = html.indexOf(marker);
if (start === -1) fail(`"${marker}" not found. The docs page format changed.`);
const from = start + marker.length;
const ends = [html.indexOf(';\n', from), html.indexOf(';</script>', from)].filter((n) => n !== -1);
if (ends.length === 0) fail('end of __redoc_state not found. The docs page format changed.');

let spec;
try {
  spec = JSON.parse(html.slice(from, Math.min(...ends))).spec?.data;
} catch (e) {
  fail(`__redoc_state is not valid JSON: ${e.message}`);
}
if (!spec?.openapi || !spec.paths) fail('__redoc_state holds no OpenAPI spec. The docs page format changed.');

mkdirSync(join(root, 'spec'), { recursive: true });
writeFileSync(join(root, 'spec', 'openapi.json'), `${JSON.stringify(spec, null, 1)}\n`);

const methods = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options'];
const ops = Object.values(spec.paths).reduce((n, p) => n + methods.filter((m) => p[m]).length, 0);
console.log(`openapi ${spec.openapi}, ${spec.info.title} ${spec.info.version}`);
console.log(`${Object.keys(spec.paths).length} paths, ${ops} operations, ${Object.keys(spec.components?.schemas ?? {}).length} schemas`);
