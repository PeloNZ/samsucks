import assert from 'node:assert/strict';
import { test } from 'node:test';

// router.js imports input.js and platform/tizen.js, which touch these globals at load.
globalThis.window = {};
globalThis.document = {
  documentElement: { classList: { contains: () => false, toggle() {} } },
  addEventListener() {},
  activeElement: null,
};
globalThis.requestAnimationFrame = () => 0;

const router = await import('../app/js/router.js');

const log = [];

function screen(name, { ambience = true, onShow = true } = {}) {
  const classes = new Set(['hidden']);
  const s = {
    el: {
      classList: {
        add: c => classes.add(c),
        remove: c => classes.delete(c),
        contains: c => classes.has(c),
      },
      parentNode: null,
    },
  };
  if (ambience) s.ambience = { restore: () => log.push(`${name}.restore`) };
  if (onShow) s.onShow = () => log.push(`${name}.onShow`);
  return s;
}

const root = {
  appendChild(el) {
    el.parentNode = this;
  },
  removeChild(el) {
    el.parentNode = null;
  },
};
router.init(root, null);

test('restore runs on push', () => {
  log.length = 0;
  router.reset(screen('a'));
  assert.deepEqual(log, ['a.restore', 'a.onShow']);
});

test('restore runs on back for the revealed screen only', () => {
  router.reset(screen('a'));
  router.push(screen('b'));
  log.length = 0;
  router.back();
  assert.deepEqual(log, ['a.restore', 'a.onShow']);
});

test('a screen without ambience is not restored and does not throw', () => {
  log.length = 0;
  router.reset(screen('a', { ambience: false }));
  assert.deepEqual(log, ['a.onShow']);
});

test('restore runs before onShow, with the element already shown', () => {
  const s = screen('a');
  s.ambience.restore = () => log.push(`restore hidden=${s.el.classList.contains('hidden')}`);
  log.length = 0;
  router.reset(s);
  assert.deepEqual(log, ['restore hidden=false', 'a.onShow']);
});

test('a hidden screen is not restored', () => {
  const a = screen('a');
  router.reset(a);
  log.length = 0;
  router.push(screen('b'));
  assert.deepEqual(log, ['b.restore', 'b.onShow']);
  assert.equal(a.el.classList.contains('hidden'), true);
});
