import assert from 'node:assert/strict';
import { test } from 'node:test';

// input.js and platform/tizen.js touch these browser globals at load.
const classes = new Set();
const listeners = {};
globalThis.window = {};
globalThis.document = {
  documentElement: {
    classList: {
      contains: c => classes.has(c),
      toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
    },
  },
  addEventListener(type, fn) {
    listeners[type] = fn;
  },
  activeElement: null,
};
globalThis.requestAnimationFrame = () => 0;

const { inject, isFast, setHandler } = await import('../app/js/input.js');

// Fire a fake keydown at the listener input.js registered; return the actions
// the handler received and whether preventDefault ran.
function press(keyCode, mods = {}) {
  const actions = [];
  let prevented = false;
  setHandler(a => actions.push(a));
  listeners.keydown({
    keyCode,
    metaKey: false,
    ctrlKey: false,
    repeat: false,
    ...mods,
    preventDefault: () => {
      prevented = true;
    },
  });
  return { actions, prevented };
}

test('desktop key P sends play', () => {
  assert.deepEqual(press(80).actions, ['play']);
});

test('desktop key U sends pause', () => {
  assert.deepEqual(press(85).actions, ['pause']);
});

test('desktop key S sends stop', () => {
  assert.deepEqual(press(83).actions, ['stop']);
});

test('desktop key F sends ff', () => {
  assert.deepEqual(press(70).actions, ['ff']);
});

test('desktop key R sends rw', () => {
  assert.deepEqual(press(82).actions, ['rw']);
});

test('desktop key 1 sends red', () => {
  assert.deepEqual(press(49).actions, ['red']);
});

test('desktop key 2 sends green', () => {
  assert.deepEqual(press(50).actions, ['green']);
});

test('desktop key 3 sends yellow', () => {
  assert.deepEqual(press(51).actions, ['yellow']);
});

test('desktop key 4 sends blue', () => {
  assert.deepEqual(press(52).actions, ['blue']);
});

test('desktop key I sends info', () => {
  assert.deepEqual(press(73).actions, ['info']);
});

test('Cmd+R and Ctrl+R go to the browser', () => {
  for (const mods of [{ metaKey: true }, { ctrlKey: true }]) {
    const { actions, prevented } = press(82, mods);
    assert.deepEqual(actions, []);
    assert.equal(prevented, false);
  }
});

test('with an INPUT focused, S types text and Back still sends back', () => {
  document.activeElement = { tagName: 'INPUT' };
  try {
    const s = press(83);
    assert.deepEqual(s.actions, []);
    assert.equal(s.prevented, false);
    assert.deepEqual(press(8).actions, ['back']);
  } finally {
    document.activeElement = null;
  }
});

test('Space sends playpause', () => {
  assert.deepEqual(press(32).actions, ['playpause']);
});

test('injected direction keys pressed in quick succession count as a held key', () => {
  inject('down');
  inject('down');
  assert.equal(isFast(), true);
});
