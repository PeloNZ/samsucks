import assert from 'node:assert/strict';
import { test } from 'node:test';

const { initInput, inject, isFast } = await import('../app/js/input.js');

function fakeDocument() {
  const classes = new Set();
  return {
    documentElement: {
      classList: {
        contains: c => classes.has(c),
        toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      },
    },
    addEventListener() {},
    activeElement: null,
  };
}

// This case runs first: the module state is shared by the cases below.
test('before initInput, isFast is false and inject throws', () => {
  assert.equal(isFast(), false);
  assert.throws(() => inject('down'), /input not initialised/);
});

test('injected direction keys pressed in quick succession count as a held key', () => {
  initInput({ document: fakeDocument(), raf: () => 0 });
  inject('down');
  inject('down');
  assert.equal(isFast(), true);
});
