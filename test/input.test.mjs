import assert from 'node:assert/strict';
import { test } from 'node:test';

const { initInput, inject, isFast, setHandler } = await import('../app/js/input.js');

// A fake document that keeps the keydown listener input.js registers.
function fakeDocument() {
  const classes = new Set();
  const listeners = {};
  return {
    listeners,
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

// Created on the first key press, so the first case above still runs before initInput.
let doc = null;

// Fire a fake keydown at the listener input.js registered; return the actions
// the handler received and whether preventDefault ran.
// takesDigits: the handler takes digit actions, as the PIN pad does; otherwise it declines them.
function press(keyCode, mods = {}, takesDigits = false) {
  if (!doc) {
    doc = fakeDocument();
    initInput({ document: doc, raf: () => 0 });
  }
  const actions = [];
  let prevented = false;
  setHandler(a => {
    if (/^digit/.test(a) && !takesDigits) return false;
    actions.push(a);
    return true;
  });
  doc.listeners.keydown({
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
  doc.activeElement = { tagName: 'INPUT' };
  try {
    const s = press(83);
    assert.deepEqual(s.actions, []);
    assert.equal(s.prevented, false);
    assert.deepEqual(press(8).actions, ['back']);
  } finally {
    doc.activeElement = null;
  }
});

test('Space sends playpause', () => {
  assert.deepEqual(press(32).actions, ['playpause']);
});

test('a digit key the handler takes sends only the digit action', () => {
  const s = press(55, {}, true);
  assert.deepEqual(s.actions, ['digit7']);
  assert.equal(s.prevented, true);
});

test('numpad digits send digit actions', () => {
  assert.deepEqual(press(96, {}, true).actions, ['digit0']);
  assert.deepEqual(press(105, {}, true).actions, ['digit9']);
});

test('desktop 1 to 4 send the digit when the handler takes it, not the colour action', () => {
  assert.deepEqual(press(49, {}, true).actions, ['digit1']);
  assert.deepEqual(press(52, {}, true).actions, ['digit4']);
});

test('a digit key the handler declines does nothing and is left to the browser', () => {
  const s = press(55);
  assert.deepEqual(s.actions, []);
  assert.equal(s.prevented, false);
});

test('a declined 1 to 4 falls back to its colour action and prevents the default', () => {
  const s = press(51);
  assert.deepEqual(s.actions, ['yellow']);
  assert.equal(s.prevented, true);
});

test('a digit with Cmd or Ctrl goes to the browser', () => {
  for (const mods of [{ metaKey: true }, { ctrlKey: true }]) {
    const s = press(49, mods, true);
    assert.deepEqual(s.actions, []);
    assert.equal(s.prevented, false);
  }
});

test('with an INPUT focused, digits type text and send no action', () => {
  doc.activeElement = { tagName: 'INPUT' };
  try {
    for (const code of [49, 55, 96]) {
      const s = press(code, {}, true);
      assert.deepEqual(s.actions, []);
      assert.equal(s.prevented, false);
    }
  } finally {
    doc.activeElement = null;
  }
});

test('inject returns whether the handler took the action', () => {
  setHandler(a => a === 'digit3');
  assert.equal(inject('digit3'), true);
  assert.equal(inject('digit4'), false);
});
