#!/usr/bin/env node
// Prints one Plex Media Server operation in compact text, or lists operations that match a keyword.
//        node op.mjs --schema <SchemaName> [--depth n]
// Response schemas start with a MediaContainer wrapper, so depth 3 reaches the item fields.
import { deref, fields, loadSpec, oneLine, operations, paramLine, parameters } from './lib.mjs';

const args = process.argv.slice(2);
const di = args.indexOf('--depth');
const depthArg = di === -1 ? undefined : Number(args.splice(di, 2)[1]);
const si = args.indexOf('--schema');
const schemaName = si === -1 ? undefined : args.splice(si, 2)[1];
const depth = depthArg ?? (schemaName ? 1 : 3);
const query = args.join(' ').trim();
if (!query && !schemaName) {
  console.error('Usage: node op.mjs <operationId | "METHOD /path" | keyword> [--depth n]');
  console.error('       node op.mjs --schema <SchemaName> [--depth n]');
  process.exit(2);
}

const spec = loadSpec();

if (schemaName) {
  const schemas = spec.components?.schemas ?? {};
  const name = Object.keys(schemas).find((k) => k.toLowerCase() === schemaName.toLowerCase());
  if (!name) {
    console.error(`No schema "${schemaName}". Schemas: ${Object.keys(schemas).join(', ')}`);
    process.exit(1);
  }
  console.log(`schema ${name}`);
  if (schemas[name].description) console.log(oneLine(schemas[name].description, 300));
  for (const l of fields(spec, { $ref: `#/components/schemas/${name}` }, depth, '  ')) console.log(l);
  process.exit(0);
}

const all = operations(spec);
const q = query.toLowerCase();

const exact = all.filter((o) => o.op.operationId.toLowerCase() === q);
const byRoute = all.filter((o) => `${o.method} ${o.path}`.toLowerCase() === q);
let hits = exact.length ? exact : byRoute;

if (hits.length === 0) {
  const words = q.split(/\s+/);
  const matches = all.filter((o) => {
    const hay = `${o.method} ${o.path} ${o.op.operationId} ${o.op.summary ?? ''} ${(o.op.tags ?? []).join(' ')}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  if (matches.length === 0) {
    console.error(`No operation matches "${query}". Search references/index.md.`);
    process.exit(1);
  }
  if (matches.length > 1) {
    console.log(`${matches.length} matches for "${query}":`);
    for (const { method, path, op } of matches) console.log(`- ${method} ${path} — ${oneLine(op.summary, 100)} (${op.operationId})`);
    process.exit(0);
  }
  hits = matches;
}

for (const o of hits) {
  const { method, path, op } = o;
  console.log(`${method} ${path}`);
  console.log(`operationId: ${op.operationId}   tags: ${(op.tags ?? []).join(', ')}`);
  console.log(`summary: ${oneLine(op.summary, 200)}`);
  if (op.description) console.log(`\n${op.description.trim()}`);

  const params = parameters(spec, o);
  if (params.length) {
    console.log('\nParameters:');
    for (const p of params) console.log(paramLine(spec, p));
  }

  const body = deref(spec, op.requestBody);
  if (body) {
    console.log(`\nRequest body${body.required ? ' (required)' : ''}:`);
    for (const [type, media] of Object.entries(body.content ?? {})) {
      console.log(`  ${type}`);
      for (const l of fields(spec, media.schema, depth, '    ')) console.log(l);
    }
  }

  console.log('\nResponses:');
  for (const [status, raw] of Object.entries(op.responses ?? {})) {
    const res = deref(spec, raw) ?? {};
    console.log(`  ${status}: ${oneLine(res.description, 140)}`);
    const media = res.content?.['application/json'];
    if (media?.schema) for (const l of fields(spec, media.schema, depth, '    ')) console.log(l);
    const hdrs = Object.keys(res.headers ?? {});
    if (hdrs.length) console.log(`    headers: ${hdrs.join(', ')}`);
  }
  console.log('');
}
