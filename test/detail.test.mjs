import assert from 'node:assert/strict';
import { test } from 'node:test';

// detail.js and its imports touch these browser globals while they load or build the screen.
const created = [];
function fakeElement(tag) {
  const classes = new Set();
  const el = {
    tag,
    style: {},
    children: [],
    className: '',
    textContent: '',
    set innerHTML(v) {
      this.children = [];
    },
    classList: {
      contains: c => classes.has(c),
      toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      add: (...c) => c.forEach(x => classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
    },
    appendChild: child => {
      el.children.push(child);
      return child;
    },
    addEventListener() {},
    setAttribute() {},
    removeAttribute() {},
    getContext: type => (type === '2d' ? { createImageData: () => ({ data: { set() {} } }), putImageData() {} } : null),
  };
  created.push(el);
  return el;
}
const docClasses = new Set();
globalThis.window = {};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.requestAnimationFrame = () => 0;
globalThis.document = {
  createElement: fakeElement,
  createElementNS: (ns, tag) => fakeElement(tag),
  body: { firstChild: null, insertBefore: node => node },
  documentElement: {
    classList: {
      contains: c => docClasses.has(c),
      toggle: (c, on) => (on ? docClasses.add(c) : docClasses.delete(c)),
    },
  },
  addEventListener() {},
  activeElement: null,
};

const { DetailScreen } = await import('../app/js/screens/detail.js');
const { session } = await import('../app/js/session.js');

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

function deferred() {
  let resolve;
  const promise = new Promise(r => {
    resolve = r;
  });
  return { promise, resolve };
}

// The episode captions on screen: every non-empty row caption.
const captions = () => created.filter(e => e.className === 'tile-cap' && e.textContent).map(e => e.textContent);

// The button labels on screen, read from the newest buttons container.
const buttonLabels = () => {
  const box = created.filter(e => e.className === 'detail-buttons').pop();
  return box.children.map(b => b.children[0].textContent);
};

function fakeShowServer(pending, metadataQueue = []) {
  const seasons = ['s1', 's2', 's3'].map(k => ({ ratingKey: k, type: 'season', title: 'Season ' + k }));
  return {
    image: () => '',
    metadata: key => metadataQueue.shift() ?? Promise.resolve({ ratingKey: key, type: 'show', title: 'Show' }),
    children: key => {
      if (key === 'show') return Promise.resolve(seasons);
      const episode = { ratingKey: 'e-' + key, type: 'episode', title: 'Episode of ' + key };
      return pending[key] ? pending[key].promise.then(() => [episode]) : Promise.resolve([episode]);
    },
  };
}

test('the episode row shows the last season requested when responses arrive out of order', async () => {
  const pending = { s2: deferred(), s3: deferred() };
  session.server = fakeShowServer(pending);
  const screen = DetailScreen({ ratingKey: 'show', type: 'show' });
  await flush();
  assert.deepEqual(captions(), ['Episode of s1']);

  screen.onKey('down'); // buttons -> seasons
  screen.onKey('right'); // season 2 request starts
  screen.onKey('right'); // season 3 request starts
  pending.s3.resolve();
  await flush();
  pending.s2.resolve();
  await flush();

  assert.deepEqual(captions(), ['Episode of s3']);
  screen.destroy();
});

test('the Play button appears when the first season request is superseded before it resolves', async () => {
  const pending = { s1: deferred(), s2: deferred() };
  session.server = fakeShowServer(pending);
  const screen = DetailScreen({ ratingKey: 'show', type: 'show' });
  await flush();

  screen.onKey('down'); // buttons -> seasons
  screen.onKey('right'); // season 2 request supersedes the first
  pending.s1.resolve();
  await flush();
  pending.s2.resolve();
  await flush();

  assert.ok(
    buttonLabels().some(label => label.startsWith('Play')),
    buttonLabels().join('|'),
  );
  screen.destroy();
});

test('the header keeps the newest item when overlapping reloads resolve out of order', async () => {
  const slow = deferred();
  const stale = { ratingKey: 'show', type: 'show', title: 'Stale' };
  const fresh = { ratingKey: 'show', type: 'show', title: 'Fresh' };
  const queue = [];
  session.server = fakeShowServer({}, queue);
  const screen = DetailScreen({ ratingKey: 'show', type: 'show' });
  await flush();
  screen.onShow(); // first show only marks the screen as shown

  queue.push(slow.promise, Promise.resolve(fresh));
  screen.onShow(); // reload that stays slow
  screen.onShow(); // newer reload that answers first
  await flush();
  slow.resolve(stale);
  await flush();

  const title = created.filter(e => e.className === 'detail-title').pop();
  assert.equal(title.textContent, 'Fresh');
  screen.destroy();
});
