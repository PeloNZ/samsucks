import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

const { initLog, log, warn, error } = await import('../app/js/util/log.js');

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

// Dev builds post every line to the devserver; the console gets the same text. Neither may hold a token.
async function captureOutput(write) {
  const posted = [];
  const consoleLines = [];
  const saved = { fetch: globalThis.fetch, log: console.log, warn: console.warn, error: console.error };
  globalThis.__DEV__ = true;
  globalThis.__DEV_HOST__ = 'dev:8790';
  globalThis.fetch = async (_url, init) => {
    posted.push(init.body);
    return {};
  };
  console.log = console.warn = console.error = (...a) => consoleLines.push(a.map(String).join(' '));
  try {
    write();
    await new Promise(resolve => setTimeout(resolve, 450));
  } finally {
    Object.assign(console, { log: saved.log, warn: saved.warn, error: saved.error });
    globalThis.fetch = saved.fetch;
    globalThis.__DEV_HOST__ = '';
  }
  return posted.join('\n') + '\n' + consoleLines.join('\n');
}

test('a URL with a token in a logged string is cleaned', async () => {
  const out = await captureOutput(() =>
    log('play', 'http://pms:32400/video/:/transcode/universal/start.m3u8?session=s1&X-Plex-Token=secret-1&path=%2Flibrary'),
  );
  assert.ok(out.includes('start.m3u8'), 'the line is still logged');
  assert.ok(!out.includes('secret-1'), out);
});

test('a token in an Error message or stack is cleaned', async () => {
  const out = await captureOutput(() =>
    error('playback failed', new Error('open http://pms:32400/library/parts/9/file.mkv?X-Plex-Token=secret-2 failed')),
  );
  assert.ok(out.includes('playback failed'));
  assert.ok(!out.includes('secret-2'), out);
});

test('a token inside a logged object is cleaned', async () => {
  const out = await captureOutput(() =>
    warn('request', { url: 'http://pms/photo?width=1&X-Plex-Token=secret-3', headers: { 'X-Plex-Token': 'secret-4' } }),
  );
  assert.ok(out.includes('request'));
  assert.ok(!out.includes('secret-3') && !out.includes('secret-4'), out);
});
