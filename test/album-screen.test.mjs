import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, beforeEach, test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

const dom = installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic, music } = await import('../app/js/music/session.js');
const { AlbumScreen } = await import('../app/js/screens/album.js');
const icons = await import('../app/js/ui/icons.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

// A fresh stack for each test. Playing opens now-playing, whose clock stops when its screen leaves the stack.
const reset = () => {
  router.init(new FakeEl('div'));
  router.reset({ el: new FakeEl('div') });
};
beforeEach(reset);
after(reset);

const flush = () => new Promise(resolve => setImmediate(resolve));
const fixture = name => JSON.parse(readFileSync(new URL('./fixtures/music/' + name, import.meta.url), 'utf8'));
// One real track from the ticket 01 probe; the album's tracks copy it.
const ITEM = fixture('play-queue-album.json').MediaContainer.Metadata[0];

const ALBUM = {
  ratingKey: '32270',
  type: 'album',
  title: '1',
  parentTitle: 'The Beatles',
  year: 2000,
  thumb: '/library/metadata/32270/thumb/1',
};

function tracks(n, { discs = 1, artist } = {}) {
  const perDisc = Math.ceil(n / discs);
  return Array.from({ length: n }, (_, i) => ({
    ...ITEM,
    ratingKey: String(500 + i + 1),
    key: '/library/metadata/' + (500 + i + 1),
    title: 'Track ' + (i + 1),
    index: (i % perDisc) + 1,
    parentIndex: Math.floor(i / perDisc) + 1,
    parentRatingKey: ALBUM.ratingKey,
    grandparentTitle: 'The Beatles',
    originalTitle: artist ? artist(i) : undefined,
    duration: 153808,
    Media: [{ ...ITEM.Media[0], Part: [{ ...ITEM.Media[0].Part[0], key: '/library/parts/' + (i + 1) + '/file.mp3' }] }],
  }));
}

// Plex behind fetch: the album's children and a play queue made from them (probe rows 1, 3, 6).
function fakePlex(list) {
  const calls = [];
  const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    calls.push({ method: init.method || 'GET', path: u.pathname, params: Object.fromEntries(u.searchParams) });
    if (u.pathname === '/library/metadata/' + ALBUM.ratingKey + '/children') return reply({ size: list.length, Metadata: list });
    if (init.method === 'POST' && u.pathname === '/playQueues') {
      const items = list.map((t, i) => ({ ...t, playQueueItemID: 2000 + i }));
      const key = u.searchParams.get('key');
      const selected = (key && items.find(t => t.key === key)) || items[0];
      return reply({ playQueueID: 88, playQueueSelectedItemID: selected.playQueueItemID, Metadata: items });
    }
    return { ok: false, status: 404, text: async () => '' };
  };
  return calls;
}

function fakeAudio() {
  const audio = { opened: [], listener: null };
  audio.create = listener => {
    audio.listener = listener;
    return { open: url => audio.opened.push(url), stop() {}, pause() {}, resume() {}, restart() {}, seek() {}, time: () => 0 };
  };
  return audio;
}

async function open(list = tracks(7)) {
  const calls = fakePlex(list);
  const audio = fakeAudio();
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  session.userId = 7;
  const store = { get: (_k, fallback) => fallback, set() {} };
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store,
    createAudio: audio.create,
    doc: { hidden: false, addEventListener() {} },
  });
  const screen = AlbumScreen(ALBUM);
  router.push(screen);
  await flush();
  return { screen, calls, audio };
}

const rowTexts = screen =>
  screen.el
    .all('track-row')
    .filter(r => r.style.visibility !== 'hidden')
    .map(r => r.find('track-num').textContent + ' ' + r.find('track-title').textContent + ' ' + r.find('track-time').textContent);

test('the album page shows the cover at 600 px, title, "Artist · year" and the numbered tracks with durations', async () => {
  const { screen } = await open();
  assert.match(screen.el.find('album-cover').src, /width=600&height=600/);
  assert.equal(screen.el.find('album-title').textContent, '1');
  assert.equal(screen.el.find('album-meta').textContent, 'The Beatles · 2000');
  assert.deepEqual(rowTexts(screen).slice(0, 2), ['1 Track 1 2:33', '2 Track 2 2:33']);
});

const playing = screen =>
  screen.el
    .all('track-row')
    .filter(r => r.classList.contains('playing'))
    .map(r => r.find('track-title').textContent);

test('Play and Shuffle show the Material icons and no text, each with an aria-label', async () => {
  const { screen } = await open();
  const buttons = screen.el.all('album-button');
  assert.deepEqual(
    buttons.map(b => [b.getAttribute('aria-label'), b.textContent, b.innerHTML]),
    [
      ['Play', '', icons.playArrow],
      ['Shuffle', '', icons.shuffle],
    ],
  );
});

test('Enter on Play plays the album from its first track and marks that row', async () => {
  const { screen, calls, audio } = await open();
  screen.onKey('up');
  screen.onKey('enter');
  await flush();
  const post = calls.find(c => c.method === 'POST');
  assert.equal(post.params.key, undefined);
  assert.equal(post.params.shuffle, undefined);
  assert.equal(audio.opened.length, 1);
  assert.deepEqual(playing(screen), ['Track 1']);
});

test('Enter on Shuffle starts a shuffled queue', async () => {
  const { screen, calls } = await open();
  screen.onKey('up');
  screen.onKey('right');
  screen.onKey('enter');
  await flush();
  assert.equal(calls.find(c => c.method === 'POST').params.shuffle, '1');
});

test('Enter on a track plays the album from that track and marks its row', async () => {
  const { screen, calls } = await open();
  screen.onKey('down');
  screen.onKey('enter');
  await flush();
  assert.equal(calls.find(c => c.method === 'POST').params.key, '/library/metadata/502');
  assert.deepEqual(playing(screen), ['Track 2']);
});

test('Up from the first track returns to the buttons, on Play', async () => {
  const { screen, calls } = await open();
  screen.onKey('up');
  screen.onKey('enter');
  await flush();
  assert.equal(calls.find(c => c.method === 'POST').params.key, undefined);
  assert.equal(
    screen.el
      .all('focus')
      .map(e => e.getAttribute('aria-label'))
      .join(),
    'Pause', // the album plays, so the focused Play button shows Pause
  );
});

test('moving through a 60-track album creates no DOM nodes and keeps the focused track on screen', async () => {
  const { screen } = await open(tracks(60));
  const before = dom.created();
  for (let i = 0; i < 40; i++) screen.onKey('down');
  assert.equal(dom.created(), before);
  const focused = screen.el.all('track-row').filter(r => r.classList.contains('focus'));
  assert.equal(focused.length, 1);
  assert.equal(focused[0].find('track-title').textContent, 'Track 41');
  assert.equal(focused[0].style.visibility, '');
});

test('an album with two discs numbers its tracks "disc-track"', async () => {
  const { screen } = await open(tracks(6, { discs: 2 }));
  assert.deepEqual(
    rowTexts(screen).map(t => t.split(' ')[0]),
    ['1-01', '1-02', '1-03', '2-01', '2-02', '2-03'],
  );
});

test('a track shows its own artist only when it differs from the album artist', async () => {
  const { screen } = await open(tracks(2, { artist: i => (i === 0 ? 'Guest' : 'The Beatles') }));
  assert.deepEqual(
    screen.el
      .all('track-artist')
      .slice(0, 2)
      .map(e => e.textContent),
    ['Guest', ''],
  );
});

test('the marker follows the next track, and the page shows it again after Back and return', async () => {
  const { screen, audio } = await open();
  screen.onKey('enter');
  await flush();
  await audio.listener.onEnd();
  assert.deepEqual(playing(screen), ['Track 2']);
  if (screen.onHide) screen.onHide();
  await audio.listener.onEnd();
  if (screen.onShow) screen.onShow();
  assert.deepEqual(playing(screen), ['Track 3']);
});

test('Back is not handled, so the router returns to the previous screen and music keeps playing', async () => {
  const { screen } = await open();
  screen.onKey('enter');
  await flush();
  assert.equal(screen.onKey('back'), false);
  assert.equal(music.current().title, 'Track 1');
});

test('Play keeps the album page on top, before and after the queue plays', async () => {
  const { screen } = await open();
  router.reset(screen);
  screen.onKey('enter');
  assert.equal(router.top(), screen);
  await flush();
  assert.equal(router.top(), screen);
  assert.equal(music.state(), 'playing');
});

test('Shuffle and Enter on a track keep the album page on top too', async () => {
  const shuffled = await open();
  router.reset(shuffled.screen);
  shuffled.screen.onKey('up');
  shuffled.screen.onKey('right');
  shuffled.screen.onKey('enter');
  await flush();
  assert.equal(router.top(), shuffled.screen);
  assert.equal(music.state(), 'playing');

  reset();
  const from = await open();
  router.reset(from.screen);
  from.screen.onKey('down');
  from.screen.onKey('enter');
  await flush();
  assert.equal(router.top(), from.screen);
  assert.equal(music.state(), 'playing');
});

test('a play that fails opens nothing', async t => {
  t.mock.method(console, 'error', () => {});
  const { screen } = await open();
  globalThis.fetch = async () => ({ ok: false, status: 500, text: async () => '' });
  screen.onKey('enter');
  await flush();
  assert.notEqual(router.top().name, 'nowplaying');
});

test('Back while the queue is made leaves the screen below alone when the play answers', async () => {
  const { screen } = await open();
  screen.onKey('enter');
  router.back();
  await flush();
  assert.notEqual(router.top().name, 'nowplaying');
});

const focusedTitles = screen =>
  screen.el.all('focus').map(e => (e.find('track-title') ? e.find('track-title').textContent : e.getAttribute('aria-label')));

test('the album page opens with focus on track 1, and Enter plays the album from it', async () => {
  const { screen, calls } = await open();
  assert.deepEqual(focusedTitles(screen), ['Track 1']);
  screen.onKey('enter');
  await flush();
  assert.equal(calls.find(c => c.method === 'POST').params.key, '/library/metadata/501');
});

test('Up from track 1 reaches Play, Right reaches Shuffle, and Down returns to track 1', async () => {
  const { screen } = await open();
  assert.equal(screen.onKey('up'), true);
  assert.deepEqual(focusedTitles(screen), ['Play']);
  screen.onKey('right');
  assert.deepEqual(focusedTitles(screen), ['Shuffle']);
  assert.equal(screen.onKey('down'), true);
  assert.deepEqual(focusedTitles(screen), ['Track 1']);
});

test('Up from Play is left to the app, so the chip can take focus', async () => {
  const { screen } = await open();
  screen.onKey('up');
  assert.equal(screen.onKey('up'), false);
});

test('the album page has an empty right column beside the tracks', async () => {
  const { screen } = await open();
  assert.ok(screen.el.classList.contains('album-l3'));
  const side = screen.el.find('album-side');
  assert.ok(side);
  assert.equal(side.children.length, 0);
  assert.equal(side.parentNode, screen.el.find('album-page'));
});

test('track numbers are the server index values, gaps included', async () => {
  const list = tracks(4);
  list[2].index = 4;
  list[3].index = 5;
  const { screen } = await open(list);
  assert.deepEqual(
    rowTexts(screen).map(t => t.split(' ')[0]),
    ['1', '2', '4', '5'],
  );
});

// The album strip: the artist's albums come from the artist's children, one call, and the strip sorts them oldest first.
const ARTIST = '90';
const STRIP_ALBUM = { ...ALBUM, parentRatingKey: ARTIST };
const album = (ratingKey, title, year, date) => ({
  ratingKey,
  type: 'album',
  title,
  parentTitle: 'The Beatles',
  parentRatingKey: ARTIST,
  year,
  originallyAvailableAt: date,
  thumb: '/library/metadata/' + ratingKey + '/thumb/1',
});
// Out of date order on purpose; 402 and 403 are two copies of one album.
const DISCOGRAPHY = [
  STRIP_ALBUM,
  album('401', 'Help!', 1965, '1965-08-06'),
  album('402', 'Abbey Road', 1969, '1969-09-26'),
  album('403', 'Abbey Road', 1969, '1969-09-26'),
];

// Plex behind fetch for the strip: the artist's albums and the tracks of each album. `hold` keeps the track answers of the albums it names until `release` runs.
function fakeStripPlex({ albums = DISCOGRAPHY, hold = [] } = {}) {
  const calls = [];
  const held = {};
  const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
  const tracksOf = key =>
    tracks(3).map(t => ({
      ...t,
      ratingKey: key + t.ratingKey,
      key: '/library/metadata/' + key + t.ratingKey,
      title: key + ' ' + t.title,
      parentRatingKey: key,
    }));
  globalThis.fetch = async url => {
    const u = new URL(String(url));
    calls.push(u.pathname);
    if (u.pathname === '/library/metadata/' + ARTIST + '/children') return reply({ size: albums.length, Metadata: albums });
    const m = u.pathname.match(/^\/library\/metadata\/(\d+)\/children$/);
    if (m) {
      const answer = reply({ size: 3, Metadata: tracksOf(m[1]) });
      if (!hold.includes(m[1])) return answer;
      return new Promise(resolve => {
        held[m[1]] = () => resolve(answer);
      });
    }
    return { ok: false, status: 404, text: async () => '' };
  };
  return { calls, release: key => held[key]() };
}

async function openStrip(options) {
  const plex = fakeStripPlex(options);
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  session.userId = 7;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: fakeAudio().create,
    doc: { hidden: false, addEventListener() {} },
  });
  const screen = AlbumScreen(STRIP_ALBUM);
  router.push(screen);
  await flush();
  return { screen, ...plex };
}

const stripTitles = screen =>
  screen.el
    .all('strip-tile')
    .filter(t => t.style.visibility !== 'hidden')
    .map(t => t.getAttribute('aria-label'));

test("the strip shows the artist's albums oldest first, with both copies of a duplicate", async () => {
  const { screen, calls } = await openStrip();
  assert.deepEqual(stripTitles(screen), ['Help!', 'Abbey Road', 'Abbey Road', '1']);
  assert.ok(calls.includes('/library/metadata/90/children'));
});

const focusedTile = screen =>
  screen.el
    .all('strip-tile')
    .filter(t => t.classList.contains('focus'))
    .map(t => t.getAttribute('aria-label'));
const focusedButton = screen =>
  screen.el
    .all('album-button')
    .filter(b => b.classList.contains('focus'))
    .map(b => b.getAttribute('aria-label'));

test('Up from Play reaches the strip on the current album, Up from the strip is left to the chip, Down returns to Play', async () => {
  const { screen } = await openStrip();
  assert.deepEqual(focusedTile(screen), []);
  screen.onKey('up'); // track 1 to Play
  assert.equal(screen.onKey('up'), true);
  assert.deepEqual(focusedTile(screen), ['1']);
  assert.deepEqual(focusedButton(screen), []);
  assert.equal(screen.onKey('up'), false);
  assert.equal(screen.onKey('down'), true);
  assert.deepEqual(focusedTile(screen), []);
  assert.deepEqual(focusedButton(screen), ['Play']);
});

const shownTracks = screen =>
  screen.el
    .all('track-row')
    .filter(r => r.style.visibility !== 'hidden')
    .map(r => r.find('track-title').textContent);

test('Left and Right on the strip change the album, its title, cover and tracks, and add no screen', async () => {
  const { screen, calls } = await openStrip();
  const stack = screen.el.parentNode.children.length;
  screen.onKey('up');
  screen.onKey('up');
  assert.equal(screen.onKey('left'), true);
  await flush();
  assert.equal(screen.el.find('album-title').textContent, 'Abbey Road');
  assert.match(screen.el.find('album-cover').src, /%2Flibrary%2Fmetadata%2F403%2Fthumb%2F1/);
  assert.deepEqual(shownTracks(screen), ['403 Track 1', '403 Track 2', '403 Track 3']);
  assert.deepEqual(focusedTile(screen), ['Abbey Road']);
  screen.onKey('left'); // the other copy
  await flush();
  assert.deepEqual(shownTracks(screen), ['402 Track 1', '402 Track 2', '402 Track 3']);
  screen.onKey('right');
  screen.onKey('right');
  await flush();
  assert.equal(screen.el.find('album-title').textContent, '1');
  assert.equal(screen.onKey('right'), true); // the last album: no move
  assert.equal(screen.el.parentNode.children.length, stack);
  assert.equal(router.top(), screen);
  assert.ok(calls.includes('/library/metadata/402/children'));
});

test("three fast Right presses show only the last album's tracks, however the answers arrive", async () => {
  // Walk to Help! (the first album), then press Right three times to reach the last one.
  const { screen, release } = await openStrip({ hold: ['402', '403', '32270'] });
  screen.onKey('up');
  screen.onKey('up');
  screen.onKey('left');
  screen.onKey('left');
  screen.onKey('left'); // Help!
  await flush();
  screen.onKey('right'); // 402
  screen.onKey('right'); // 403
  screen.onKey('right'); // 1
  release('32270');
  await flush();
  assert.deepEqual(shownTracks(screen), ['32270 Track 1', '32270 Track 2', '32270 Track 3']);
  release('403'); // late answers for albums no longer shown
  release('402');
  await flush();
  assert.deepEqual(shownTracks(screen), ['32270 Track 1', '32270 Track 2', '32270 Track 3']);
  assert.equal(screen.el.find('album-title').textContent, '1');
});

test('the strip scrolls by transform, reuses its tiles and creates no DOM node while moving', async () => {
  const many = [
    STRIP_ALBUM,
    ...Array.from({ length: 40 }, (_, i) =>
      album(String(600 + i), 'Album ' + i, 1970 + (i % 10), '19' + (70 + (i % 10)) + '-01-' + String(10 + i).padStart(2, '0')),
    ),
  ];
  const { screen } = await openStrip({ albums: many });
  screen.onKey('up');
  screen.onKey('up');
  const tiles = screen.el.all('strip-tile').length;
  const before = dom.created();
  for (let i = 0; i < 30; i++) screen.onKey('left');
  await flush();
  assert.equal(dom.created(), before);
  assert.equal(screen.el.all('strip-tile').length, tiles);
  assert.match(screen.el.find('strip-track').style.transform, /^translateX\(-?\d+px\)$/);
  assert.ok(stripTitles(screen).length <= tiles);
  assert.equal(focusedTile(screen).length, 1);
});

const playButton = screen => {
  const b = screen.el.all('album-button')[0];
  return [b.getAttribute('aria-label'), b.innerHTML];
};
const PLAY = ['Play', icons.playArrow];
const PAUSE = ['Pause', icons.pauseBars];

test('Play shows Pause on the press, before the queue is ready, and stays Pause once it plays', async () => {
  const { screen } = await open();
  assert.deepEqual(playButton(screen), PLAY);
  screen.onKey('up');
  screen.onKey('enter');
  assert.equal(music.state(), 'loading');
  assert.deepEqual(playButton(screen), PAUSE);
  await flush();
  assert.equal(music.state(), 'playing');
  assert.deepEqual(playButton(screen), PAUSE);
});

test('a press on Pause while the queue loads cancels the play', async () => {
  const { screen, audio } = await open();
  screen.onKey('up');
  screen.onKey('enter');
  screen.onKey('enter');
  assert.equal(music.state(), 'stopped');
  assert.deepEqual(playButton(screen), PLAY);
  await flush();
  assert.equal(music.state(), 'stopped');
  assert.deepEqual(audio.opened, []);
});

test('the Play button toggles: Pause pauses, then Play resumes', async () => {
  const { screen } = await open();
  screen.onKey('up');
  screen.onKey('enter');
  await flush();
  screen.onKey('enter');
  assert.equal(music.state(), 'paused');
  assert.deepEqual(playButton(screen), PLAY);
  screen.onKey('enter');
  assert.equal(music.state(), 'playing');
  assert.deepEqual(playButton(screen), PAUSE);
});

test('the Play button shows Play while another source plays, and a press starts this album', async () => {
  const { screen, calls } = await open();
  await music.play({ kind: 'album', item: { ratingKey: '999', title: 'Other' } });
  assert.deepEqual(playButton(screen), PLAY);
  screen.onKey('up');
  screen.onKey('enter');
  assert.equal(calls.filter(c => c.method === 'POST').pop().params.uri, 'server://m1/com.plexapp.plugins.library/library/metadata/32270');
  await flush();
  assert.deepEqual(playButton(screen), PAUSE);
});

test('the Play button follows a state change made elsewhere', async () => {
  const { screen } = await open();
  screen.onKey('up');
  screen.onKey('enter');
  await flush();
  music.pause();
  assert.deepEqual(playButton(screen), PLAY);
  music.stop();
  assert.deepEqual(playButton(screen), PLAY);
});
