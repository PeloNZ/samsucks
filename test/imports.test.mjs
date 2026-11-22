import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Importing a module must do no work: no listeners, no storage reads, no window access.
// This test runs with none of the browser globals and fails if any import throws.
const root = fileURLToPath(new URL('../app/js', import.meta.url));
const BROWSER_GLOBALS = ['window', 'document', 'localStorage'];
const SKIP = new Set(['main.js', 'dev', 'vendor']);

function modules(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (dir === root && SKIP.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...modules(path));
    else if (entry.name.endsWith('.js')) found.push(path);
  }
  return found;
}

test('every module under app/js imports with no window, document or localStorage', async () => {
  // Node 26 defines a built-in localStorage getter, so remove the globals and restore them after.
  const saved = BROWSER_GLOBALS.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  for (const name of BROWSER_GLOBALS) delete globalThis[name];
  try {
    for (const name of BROWSER_GLOBALS) assert.equal(name in globalThis, false, name);
    const failures = [];
    for (const path of modules(root)) {
      try {
        await import(pathToFileURL(path).href);
      } catch (e) {
        failures.push(`${relative(root, path)}: ${e.message}`);
      }
    }
    assert.deepEqual(failures, []);
  } finally {
    for (const [name, descriptor] of saved) if (descriptor) Object.defineProperty(globalThis, name, descriptor);
  }
});
