import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

const { initLog } = await import('../app/js/util/log.js');

afterEach(() => {
  globalThis.window = undefined;
  globalThis.__DEV__ = false;
});

function fakeWindow() {
  const listeners = [];
  globalThis.window = { addEventListener: (type, fn) => listeners.push([type, fn]) };
  return listeners;
}

test('in a release build initLog adds no handlers', () => {
  const listeners = fakeWindow();
  initLog();
  assert.deepEqual(listeners, []);
});

test('in a dev build initLog adds the error and unhandledrejection handlers', () => {
  globalThis.__DEV__ = true;
  const listeners = fakeWindow();
  initLog();
  assert.deepEqual(
    listeners.map(([type]) => type),
    ['error', 'unhandledrejection'],
  );
});
