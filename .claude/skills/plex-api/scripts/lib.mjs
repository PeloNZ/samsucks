// Shared helpers for build-refs.mjs and op.mjs.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const METHODS = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options'];

export function loadSpec() {
  return JSON.parse(readFileSync(join(root, 'spec', 'openapi.json'), 'utf8'));
}

/** Every operation as { method, path, op, pathItem }. */
export function operations(spec) {
  const out = [];
  for (const [path, pathItem] of Object.entries(spec.paths)) {
    for (const method of METHODS) {
      if (pathItem[method]) out.push({ method: method.toUpperCase(), path, op: pathItem[method], pathItem });
    }
  }
  return out;
}

export function deref(spec, node) {
  let n = node;
  for (let i = 0; n && n.$ref && i < 10; i++) {
    n = n.$ref
      .replace(/^#\//, '')
      .split('/')
      .reduce((o, k) => o?.[k.replace(/~1/g, '/').replace(/~0/g, '~')], spec);
  }
  return n;
}

const refName = (node) => node.$ref.split('/').pop();

/** Short type label for a schema: "string", "string enum(a|b)", "Hub[]". */
function label(spec, schema) {
  if (!schema) return 'any';
  if (schema.$ref) return refName(schema);
  if (schema.allOf) return schema.allOf.map((s) => label(spec, s)).join(' & ');
  if (schema.oneOf || schema.anyOf) return (schema.oneOf || schema.anyOf).map((s) => label(spec, s)).join(' | ');
  if (schema.enum) return `${schema.type ?? 'string'} enum(${schema.enum.join('|')})`;
  if (schema.type === 'array') return `${label(spec, schema.items)}[]`;
  if (Array.isArray(schema.type)) return schema.type.join('|');
  return schema.type ?? (schema.properties ? 'object' : 'any');
}

/**
 * Lists object fields as indented text lines. `$ref` and `allOf` are merged and followed `depth` levels.
 * A named schema expands once per call; later uses show only the name.
 * @returns {string[]}
 */
export function fields(spec, schema, depth = 2, indent = '', seen = new Set()) {
  const lines = [];
  const walk = (s, level, pad) => {
    if (!s) return;
    const key = s.$ref;
    if (key) {
      if (seen.has(key)) return;
      seen.add(key);
    }
    const node = deref(spec, s);
    if (!node) return;
    if (node.allOf) {
      for (const part of node.allOf) walk(part, level, pad);
      return;
    }
    if (node.type === 'array' && node.items) {
      walk(node.items, level, pad);
      return;
    }
    for (const [name, prop] of Object.entries(node.properties ?? {})) {
      const p = deref(spec, prop) ?? {};
      const req = (node.required ?? []).includes(name) ? ' (required)' : '';
      const note = p.description ? ` — ${oneLine(p.description, 100)}` : '';
      lines.push(`${pad}${name}: ${label(spec, prop)}${req}${note}`);
      const inner = prop.type === 'array' ? prop.items : prop;
      if (level > 1 && inner && (inner.$ref || inner.properties || inner.allOf)) walk(inner, level - 1, `${pad}  `);
    }
  };
  walk(schema, depth, indent);
  return lines;
}

export function oneLine(text, max = 160) {
  const t = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** Operation parameters (path-level and operation-level), `$ref` resolved. */
export function parameters(spec, { op, pathItem }) {
  return [...(pathItem.parameters ?? []), ...(op.parameters ?? [])].map((p) => deref(spec, p)).filter(Boolean);
}

export function paramLine(spec, p) {
  const s = deref(spec, p.schema) ?? {};
  const bits = [`${p.name} (${p.in}${p.required ? ', required' : ''}): ${label(spec, p.schema)}`];
  if (s.default !== undefined) bits.push(`default ${JSON.stringify(s.default)}`);
  const text = oneLine(p.description, 220);
  return `- ${bits.join(', ')}${text ? ` — ${text}` : ''}`;
}

export { label };
