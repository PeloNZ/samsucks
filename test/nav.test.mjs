import assert from 'node:assert/strict';
import { test } from 'node:test';

const { screenFor } = await import('../app/js/nav.js');

test('a route builds the screen its id names, from the item and options', () => {
  const item = { type: 'show', ratingKey: '1' };
  const table = { detail: (it, opts) => ({ built: 'detail', it, opts }) };
  const screen = screenFor({ screen: 'detail', item, opts: { autoplay: true } }, table);
  assert.deepEqual(screen, { built: 'detail', it: item, opts: { autoplay: true } });
});

test('an unknown screen id logs a warning and builds nothing', t => {
  const warn = t.mock.method(console, 'warn', () => {});
  assert.equal(screenFor({ screen: 'photos', item: {} }, { detail: () => ({}) }), null);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(String(warn.mock.calls[0].arguments[0]), /photos/);
});

test('no route builds nothing and does not throw', () => {
  assert.equal(screenFor(null, {}), null);
});
