import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

const dom = installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic, music } = await import('../app/js/music/session.js');
const { NowPlayingScreen } = await import('../app/js/screens/nowplaying.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const flush = () => new Promise(resolve => setImmediate(resolve));
const fixture = name => JSON.parse(readFileSync(new URL('./fixtures/music/' + name, import.meta.url), 'utf8'));
// One real queue item (ticket 01 probe); the fake queue copies it.
const ITEM = fixture('play-queue-album.json').MediaContainer.Metadata[0];

const ALBUM = { ratingKey: '32270', type: 'album', title: 'Salt Flats' };

function tracks(n) {
  return Array.from({ length: n }, (_, i) => ({
    ...ITEM,
    playQueueItemID: 2000 + i,
    ratingKey: String(500 + i + 1),
    key: '/library/metadata/' + (500 + i + 1),
    title: 'Track ' + (i + 1),
    grandparentTitle: 'Marlow Quay',
    parentTitle: 'Salt Flats',
    parentYear: 2019,
    duration: 221000,
    Media: [{ ...ITEM.Media[0], Part: [{ ...ITEM.Media[0].Part[0], key: '/library/parts/' + (i + 1) + '/file.mp3' }] }],
  }));
}

// Plex behind fetch: a play queue of `list`. The POST answer holds the first 11 items; a read holds `window` each side.
function fakePlex(list) {
  const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    const items = list.map((t, i) => ({ ...t, playQueueItemID: 2000 + i }));
    if (init.method === 'POST' && u.pathname === '/playQueues') {
      return reply({ playQueueID: 88, playQueueSelectedItemID: 2000, Metadata: items.slice(0, 11) });
    }
    if (u.pathname === '/playQueues/88') {
      const at = Number(u.searchParams.get('center')) - 2000;
      const size = Number(u.searchParams.get('window'));
      return reply({ playQueueID: 88, playQueueSelectedItemID: 2000, Metadata: items.slice(Math.max(0, at - size), at + size + 1) });
    }
    return { ok: false, status: 404, text: async () => '' };
  };
}

function fakeAudio() {
  const audio = { opened: [], calls: [], now: 0, listener: null };
  audio.create = listener => {
    audio.listener = listener;
    return {
      open: url => audio.opened.push(url),
      stop() {},
      pause: () => audio.calls.push('pause'),
      resume: () => audio.calls.push('resume'),
      restart: () => audio.calls.push('restart'),
      seek() {},
      time: () => audio.now,
    };
  };
  return audio;
}

// Plays an album of `n` tracks and opens now-playing on top of a base screen, as the router does.
async function open({ n = 8, album = ALBUM } = {}) {
  fakePlex(tracks(n));
  const audio = fakeAudio();
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: audio.create,
    doc: { hidden: false, addEventListener() {} },
  });
  await music.play({ album });
  await flush();
  router.init(new FakeEl('div'));
  router.reset({ el: new FakeEl('div') });
  const screen = NowPlayingScreen();
  router.push(screen);
  return { screen, audio };
}

const text = (screen, cls) => screen.el.find(cls).textContent;
const rows = screen =>
  screen.el
    .all('np-row')
    .filter(r => r.style.visibility !== 'hidden')
    .map(r => r.find('np-row-title').textContent);
const focused = screen =>
  screen.el
    .all('focus')
    .map(e => e.getAttribute('aria-label') || e.find('np-row-title').textContent)
    .join();

test('now-playing shows the cover at 600 px, the title, "Artist · Album (year)" and "Playing from" the album', async () => {
  const { screen } = await open();
  assert.match(screen.el.find('np-cover').src, /width=600&height=600/);
  assert.equal(text(screen, 'np-title'), 'Track 1');
  assert.equal(text(screen, 'np-meta'), 'Marlow Quay · Salt Flats (2019)');
  assert.equal(text(screen, 'np-from'), 'Playing from Salt Flats');
});

test('the buttons are Previous, Pause and Next, each with an aria-label, and focus starts on Pause', async () => {
  const { screen } = await open();
  const buttons = screen.el.all('np-button');
  assert.deepEqual(
    buttons.map(b => b.getAttribute('aria-label')),
    ['Previous', 'Pause', 'Next'],
  );
  assert.deepEqual(
    buttons.map(b => b.textContent),
    ['Previous', 'Pause', 'Next'],
  );
  assert.equal(focused(screen), 'Pause');
});

test('Enter on Pause pauses and the button reads Play; Enter again resumes', async () => {
  const { screen, audio } = await open();
  screen.onKey('enter');
  assert.deepEqual(audio.calls, ['pause']);
  assert.equal(screen.el.all('np-button')[1].getAttribute('aria-label'), 'Play');
  screen.onKey('enter');
  assert.deepEqual(audio.calls, ['pause', 'resume']);
  assert.equal(screen.el.all('np-button')[1].textContent, 'Pause');
});

test('Right then Enter plays the next track and the screen shows it', async () => {
  const { screen } = await open();
  screen.onKey('right');
  screen.onKey('enter');
  await flush();
  assert.equal(text(screen, 'np-title'), 'Track 2');
  assert.deepEqual(rows(screen).slice(0, 2), ['Track 3', 'Track 4']);
});

test('Left then Enter at the start of the first track restarts it', async () => {
  const { screen, audio } = await open();
  screen.onKey('left');
  screen.onKey('enter');
  assert.deepEqual(audio.calls, ['restart']);
});

test('focus does not wrap on the buttons', async () => {
  const { screen } = await open();
  screen.onKey('left');
  screen.onKey('left');
  assert.equal(focused(screen), 'Previous');
  for (let i = 0; i < 4; i++) screen.onKey('right');
  assert.equal(focused(screen), 'Next');
});
