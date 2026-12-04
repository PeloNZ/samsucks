import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const lint = async code => {
  const [result] = await new ESLint({ cwd: new URL('..', import.meta.url).pathname }).lintText(code, { filePath: 'app/js/probe.js' });
  return result.messages.map(m => m.ruleId);
};

test('lint rejects a built-in that Chromium 56 lacks', async () => {
  assert.ok((await lint('export const f = o => Object.hasOwn(o, "a");\n')).includes('es-x/no-object-hasown'));
  assert.ok((await lint('export const f = () => Object.fromEntries([]);\n')).includes('es-x/no-object-fromentries'));
});

test('lint rejects a web API that Chromium 56 lacks', async () => {
  assert.ok((await lint('export const f = () => new ResizeObserver(() => {});\n')).includes('compat/compat'));
});

test('lint accepts code that Chromium 56 runs, and syntax that esbuild lowers', async () => {
  assert.deepEqual(
    await lint('export const f = (o, a) => ({ ...o, n: a?.length, k: Object.prototype.hasOwnProperty.call(o, "k") });\n'),
    [],
  );
});
