import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { deviceInfo, isTizen } from '../app/js/platform/tizen.js';

afterEach(() => {
  globalThis.window = undefined;
});

test('isTizen reads window.tizen when it is called, not when the module loads', () => {
  globalThis.window = {};
  assert.equal(isTizen(), false);
  globalThis.window = { tizen: {} };
  assert.equal(isTizen(), true);
});

test('isTizen is false when there is no window', () => {
  assert.equal(isTizen(), false);
});

test('deviceInfo reports the Samsung platform on a TV and Web elsewhere', () => {
  globalThis.window = { tizen: {} };
  assert.equal(deviceInfo().platform, 'Samsung');
  globalThis.window = {};
  assert.equal(deviceInfo().platform, 'Web');
});
