import assert from 'node:assert/strict';
import { test } from 'node:test';

const router = await import('../app/js/router.js');
const { initInput, inject } = await import('../app/js/input.js');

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

// The router's key handler reports to input.js whether a screen or the global handler took the key.
test('the key handler returns true when the top screen takes the action', () => {
  initInput({ document: { documentElement: { classList: { contains: () => false, toggle() {} } }, addEventListener() {} }, raf: () => 0 });
  const s = screen('a');
  s.onKey = a => a === 'digit5';
  router.reset(s);
  assert.equal(inject('digit5'), true);
  assert.equal(inject('digit6'), false);
});

test('the key handler returns true when the global handler takes the action', () => {
  router.init(root, a => a === 'digit1');
  router.reset(screen('a'));
  assert.equal(inject('digit1'), true);
  assert.equal(inject('digit2'), false);
  router.init(root, null);
});

test('a key the top screen takes never reaches the global handler', () => {
  const seen = [];
  router.init(root, a => {
    seen.push(a);
    return true;
  });
  const s = screen('a');
  s.onKey = a => a === 'digit5';
  router.reset(s);
  assert.equal(inject('digit5'), true);
  assert.deepEqual(seen, []);
  assert.equal(inject('digit6'), true);
  assert.deepEqual(seen, ['digit6']);
  router.init(root, null);
});

test('a key the priority handler takes never reaches the top screen or the global handler', () => {
  const seen = [];
  router.init(
    root,
    a => {
      seen.push('global ' + a);
      return true;
    },
    a => a === 'playpause',
  );
  const s = screen('a');
  s.onKey = a => {
    seen.push('screen ' + a);
    return true;
  };
  router.reset(s);
  assert.equal(inject('playpause'), true);
  assert.deepEqual(seen, []);
  assert.equal(inject('enter'), true);
  assert.deepEqual(seen, ['screen enter']);
  router.init(root, null);
});

test('top-change listeners run before the new top screen shows, so its onShow sees their changes', () => {
  const seen = [];
  const off = router.onTopChange(() => seen.push('top ' + router.top().name));
  const named = name => Object.assign(screen(name, { ambience: false, onShow: false }), { name, onShow: () => seen.push('show ' + name) });
  router.reset(named('a'));
  router.push(named('b'));
  router.back();
  off();
  assert.deepEqual(seen, ['top a', 'show a', 'top b', 'show b', 'top a', 'show a']);
});

test('top-change listeners hear every push, replace, reset and back', () => {
  const tops = [];
  const off = router.onTopChange(() => tops.push(router.top().name));
  const named = name => Object.assign(screen(name), { name });
  router.reset(named('a'));
  router.push(named('b'));
  router.replace(named('c'));
  router.back();
  off();
  router.push(named('d'));
  assert.deepEqual(tops, ['a', 'b', 'c', 'a']);
});
