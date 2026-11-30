import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, beforeEach, test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

const dom = installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic, music } = await import('../app/js/music/session.js');
const { NowPlayingScreen } = await import('../app/js/screens/nowplaying.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');
const { currentColors, useAmbience } = await import('../app/js/ui/backdrop.js');
const icons = await import('../app/js/ui/icons.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const flush = () => new Promise(resolve => setImmediate(resolve));
const fixture = name => JSON.parse(readFileSync(new URL('./fixtures/music/' + name, import.meta.url), 'utf8'));
// One real queue item (ticket 01 probe); the fake queue copies it.
const ITEM = fixture('play-queue-album.json').MediaContainer.Metadata[0];

const ALBUM = { ratingKey: '32270', type: 'album', title: 'Salt Flats' };

function tracks(n, albumOf = () => ITEM.parentRatingKey, discOf = () => 1) {
  return Array.from({ length: n }, (_, i) => ({
    ...ITEM,
    parentRatingKey: albumOf(i),
    playQueueItemID: 2000 + i,
    index: i + 1,
    parentIndex: discOf(i),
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
// `colors` maps an album's ratingKey to the UltraBlurColors its metadata holds; a queue item has none.
// `rate` is the HTTP status `/:/rate` answers; `rates` collects the ratings sent.
function fakePlex(list, colors = {}, rate = 200, rates = [], children = () => []) {
  const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
  let shuffled = false;
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    const natural = list.map((t, i) => ({ ...t, playQueueItemID: 2000 + i }));
    // Shuffle keeps the selected first item first and reverses the rest; unshuffle restores the order (probe.md row 8).
    const items = shuffled ? [natural[0], ...natural.slice(1).reverse()] : natural;
    if (init.method === 'POST' && u.pathname === '/playQueues') {
      return reply({ playQueueID: 88, playQueueSelectedItemID: 2000, Metadata: items.slice(0, 11) });
    }
    if (init.method === 'PUT' && /^\/playQueues\/88\/(un)?shuffle$/.test(u.pathname)) {
      shuffled = !u.pathname.endsWith('/unshuffle');
      const order = shuffled ? [natural[0], ...natural.slice(1).reverse()] : natural;
      return reply({ playQueueID: 88, playQueueSelectedItemID: 2000, playQueueShuffled: shuffled, Metadata: order.slice(0, 11) });
    }
    if (u.pathname === '/playQueues/88') {
      const at = items.findIndex(t => t.playQueueItemID === Number(u.searchParams.get('center')));
      const size = Number(u.searchParams.get('window'));
      return reply({ playQueueID: 88, playQueueSelectedItemID: 2000, Metadata: items.slice(Math.max(0, at - size), at + size + 1) });
    }
    if (init.method === 'PUT' && u.pathname === '/:/rate') {
      rates.push(u.searchParams.get('rating'));
      return { ok: rate === 200, status: rate, text: async () => '' };
    }
    const kids = u.pathname.match(/^\/library\/metadata\/(\w+)\/children$/);
    if (kids) {
      const answer = children(kids[1]);
      if (answer instanceof Error) return { ok: false, status: 500, text: async () => '' };
      return reply({ Metadata: answer });
    }
    const album = u.pathname.match(/^\/library\/metadata\/(\w+)$/);
    if (album && colors[album[1]]) return reply({ Metadata: [{ ratingKey: album[1], type: 'album', UltraBlurColors: colors[album[1]] }] });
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
async function open({
  n = 8,
  album = ALBUM,
  kind = 'album',
  bare = false,
  noThumb = false,
  albumOf,
  discOf,
  colors,
  userRating,
  rate = 200,
  children,
} = {}) {
  let list = tracks(n, albumOf, discOf);
  if (userRating !== undefined) list = list.map(t => ({ ...t, userRating }));
  if (bare) list = list.map(t => ({ ...t, parentTitle: undefined, parentYear: undefined }));
  if (noThumb) list = list.map(t => ({ ...t, thumb: undefined, parentThumb: undefined }));
  const rates = [];
  const childrenAsked = [];
  const answer = key => {
    childrenAsked.push(key);
    return children ? children(key) : [];
  };
  fakePlex(list, colors, rate, rates, answer);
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
  await music.play({ kind, item: album });
  await flush();
  router.init(new FakeEl('div'));
  router.reset({ el: new FakeEl('div') });
  const screen = NowPlayingScreen();
  router.push(screen);
  return { screen, audio, rates, childrenAsked };
}

// Leaving the shown screen stops its clock. It runs before a test mocks timers, so the process can exit.
const leave = () => {
  router.init(new FakeEl('div'));
  router.reset({ el: new FakeEl('div') });
};
beforeEach(leave);
after(leave);

const button = (screen, i) => screen.el.all('np-button')[i];
const text = (screen, cls) => screen.el.find(cls).textContent;
const rows = screen =>
  screen.el
    .all('np-row')
    .filter(r => r.style.visibility !== 'hidden')
    .map(r => r.find('np-row-title').textContent);
const numbers = screen =>
  screen.el
    .all('np-row')
    .filter(r => r.style.visibility !== 'hidden')
    .map(r => r.find('np-row-num').textContent);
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

test('a track with no cover uses the cover of the album it plays from, and with neither shows no picture', async () => {
  const withAlbumCover = await open({ noThumb: true, album: { ...ALBUM, thumb: '/library/metadata/32270/thumb/9' } });
  assert.match(withAlbumCover.screen.el.find('np-cover').src, /width=600&height=600.*thumb%2F9/);
  const none = await open({ noThumb: true });
  assert.equal(none.screen.el.find('np-cover').src, undefined);
});

test('a track with no album title or year shows the artist alone', async () => {
  const { screen } = await open({ bare: true });
  assert.equal(text(screen, 'np-meta'), 'Marlow Quay');
});

test('an album with no year shows "Artist · Album"', async () => {
  const { screen } = await open();
  music.current().parentYear = undefined;
  screen.onKey('left'); // renders again
  assert.equal(text(screen, 'np-meta'), 'Marlow Quay · Salt Flats');
});

test('the buttons are Previous, Pause, Next, Shuffle, Repeat and Star, each with an aria-label, and focus starts on Pause', async () => {
  const { screen } = await open();
  const buttons = screen.el.all('np-button');
  assert.deepEqual(
    buttons.map(b => b.getAttribute('aria-label')),
    ['Previous', 'Pause', 'Next', 'Shuffle', 'Repeat', 'Rating: not rated'],
  );
  assert.equal(focused(screen), 'Pause');
});

test('Previous, Play/Pause, Next, Shuffle and Repeat show an icon and no text; Star keeps its glyphs', async () => {
  const { screen } = await open();
  const buttons = screen.el.all('np-button');
  assert.deepEqual(
    buttons.map(b => b.textContent),
    ['', '', '', '', '', '☆☆☆☆☆'],
  );
  assert.deepEqual(
    buttons.slice(0, 3).map(b => b.innerHTML),
    [icons.previous, icons.pauseBars, icons.next],
  );
  // The icon size and padding apply to the five icon buttons; Star keeps the plain button size.
  assert.deepEqual(
    buttons.map(b => b.classList.contains('btn-icon')),
    [true, true, true, true, true, false],
  );
});

test('Enter on Pause pauses and the button reads Play; Enter again resumes', async () => {
  const { screen, audio } = await open();
  screen.onKey('enter');
  assert.deepEqual(audio.calls, ['pause']);
  assert.equal(screen.el.all('np-button')[1].getAttribute('aria-label'), 'Play');
  screen.onKey('enter');
  assert.deepEqual(audio.calls, ['pause', 'resume']);
  assert.equal(screen.el.all('np-button')[1].getAttribute('aria-label'), 'Pause');
});

test('Play/Pause shows the pause icon while playing and the play icon while paused', async () => {
  const { screen } = await open();
  assert.equal(button(screen, 1).innerHTML, icons.pauseBars);
  screen.onKey('enter');
  assert.equal(button(screen, 1).innerHTML, icons.playArrow);
  screen.onKey('enter');
  assert.equal(button(screen, 1).innerHTML, icons.pauseBars);
});

test('Right then Enter plays the next track and the screen shows it', async () => {
  const { screen } = await open();
  screen.onKey('right');
  screen.onKey('enter');
  await flush();
  assert.equal(text(screen, 'np-title'), 'Track 2');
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
  for (let i = 0; i < 6; i++) screen.onKey('right');
  assert.equal(focused(screen), 'Rating: not rated');
});

test('Enter on Shuffle shuffles the queue: the button is pressed and Up next shows the new order; Enter again unshuffles', async () => {
  const { screen } = await open();
  screen.onKey('right');
  screen.onKey('right');
  screen.onKey('enter');
  await flush();
  assert.equal(button(screen, 3).getAttribute('aria-pressed'), 'true');
  assert.ok(button(screen, 3).classList.contains('on'));
  assert.deepEqual(rows(screen).slice(0, 5), ['Track 8', 'Track 7', 'Track 6', 'Track 5', 'Track 4']);
  screen.onKey('enter');
  await flush();
  assert.equal(button(screen, 3).getAttribute('aria-pressed'), 'false');
  assert.ok(!button(screen, 3).classList.contains('on'));
  assert.deepEqual(rows(screen).slice(0, 5), ['Track 2', 'Track 3', 'Track 4', 'Track 5', 'Track 6']);
});

test('only Shuffle and Repeat are toggles', async () => {
  const { screen } = await open();
  assert.deepEqual(
    screen.el.all('np-button').map(b => b.classList.contains('np-toggle')),
    [false, false, false, true, true, false],
  );
});

test('Shuffle shows its icon with no text, on when shuffled and off when not', async () => {
  const { screen } = await open();
  assert.equal(button(screen, 3).innerHTML, icons.shuffle);
  assert.equal(button(screen, 3).textContent, '');
  assert.equal(button(screen, 3).getAttribute('aria-label'), 'Shuffle');
  assert.ok(!button(screen, 3).classList.contains('on'));
  screen.onKey('right');
  screen.onKey('right');
  screen.onKey('enter');
  await flush();
  assert.equal(button(screen, 3).innerHTML, icons.shuffle);
  assert.ok(button(screen, 3).classList.contains('on'));
});

test('Enter on Repeat cycles it: Repeat all, Repeat one, then Repeat (off); the icon and class show the state', async () => {
  const { screen } = await open();
  for (let i = 0; i < 3; i++) screen.onKey('right');
  const seen = [];
  const b = button(screen, 4);
  seen.push([b.innerHTML, b.textContent, b.getAttribute('aria-label'), b.classList.contains('on')]);
  for (let i = 0; i < 3; i++) {
    screen.onKey('enter');
    seen.push([b.innerHTML, b.textContent, b.getAttribute('aria-label'), b.classList.contains('on')]);
  }
  assert.deepEqual(seen, [
    [icons.repeat, '', 'Repeat', false],
    [icons.repeat, '', 'Repeat all', true],
    [icons.repeatOne, '', 'Repeat one', true],
    [icons.repeat, '', 'Repeat', false],
  ]);
});

const px = value => Number(/-?\d+(\.\d+)?/.exec(value)[0]);

test('Up next shows 5 rows of a longer queue, from the item after the current one', async () => {
  const { screen } = await open({ n: 40 });
  assert.equal(screen.el.find('np-list').style.height, '300px');
  assert.deepEqual(rows(screen).slice(0, 3), ['Track 2', 'Track 3', 'Track 4']);
  assert.equal(screen.el.find('np-rows').style.transform, 'translateY(0px)');
});

test('the list has a scroll indicator only when it is longer than 5 rows', async () => {
  const long = await open({ n: 40 });
  assert.equal(long.screen.el.find('np-scroll').classList.contains('on'), true);
  const short = await open({ n: 6 });
  assert.equal(short.screen.el.find('np-scroll').classList.contains('on'), false);
});

test('Down from the buttons enters the list on the first row; Up from the first row returns to the buttons', async () => {
  const { screen } = await open({ n: 40 });
  screen.onKey('down');
  assert.equal(focused(screen), 'Track 2');
  screen.onKey('down');
  assert.equal(focused(screen), 'Track 3');
  screen.onKey('up');
  screen.onKey('up');
  assert.equal(focused(screen), 'Pause');
});

test('Down with nothing in Up next stays on the buttons', async () => {
  const { screen } = await open({ n: 1 });
  screen.onKey('down');
  assert.equal(focused(screen), 'Pause');
});

test('focus does not wrap in the list', async () => {
  const { screen } = await open({ n: 8 }); // 6 held after Track 1... the POST answer holds 7 up next
  screen.onKey('down');
  for (let i = 0; i < 20; i++) screen.onKey('down');
  assert.equal(focused(screen), 'Track 8');
});

test('Enter on a row jumps to that item and focus returns to the buttons', async () => {
  const { screen } = await open({ n: 40 });
  screen.onKey('down');
  screen.onKey('down');
  screen.onKey('down');
  screen.onKey('enter');
  assert.equal(music.current().title, 'Track 4');
  assert.equal(text(screen, 'np-title'), 'Track 4');
  assert.equal(focused(screen), 'Pause');
  assert.deepEqual(rows(screen).slice(0, 2), ['Track 5', 'Track 6']);
});

test('when the track changes the rows show the items after the new current track', async () => {
  const { screen } = await open({ n: 40 });
  screen.onKey('right');
  screen.onKey('enter');
  assert.deepEqual(rows(screen).slice(0, 2), ['Track 3', 'Track 4']);
});

test('moving through a long Up next list creates no DOM nodes and keeps the focused row inside the 5 visible rows', async () => {
  const { screen } = await open({ n: 60 });
  screen.onKey('down');
  const before = dom.created();
  for (let i = 0; i < 30; i++) screen.onKey('down');
  assert.equal(dom.created(), before);
  const row = screen.el.all('np-row').find(r => r.classList.contains('focus'));
  assert.equal(row.find('np-row-title').textContent, 'Track 32');
  assert.equal(row.style.visibility, '');
  const top = px(row.style.transform) + px(screen.el.find('np-rows').style.transform);
  assert.ok(top >= 0 && top <= 240, 'row top ' + top);
});

const BLUE = { topLeft: '0a1a4f', topRight: '10286e', bottomLeft: '050b26', bottomRight: '081a3d' };
const RED = { topLeft: '4b0c07', topRight: '141314', bottomLeft: '0b0b0b', bottomRight: '356e05' };

test("the backdrop uses the UltraBlurColors of the current track's album and follows a track change", async () => {
  const { screen } = await open({ n: 3, albumOf: i => (i === 0 ? 'A' : 'B'), colors: { A: BLUE, B: RED } });
  await flush();
  assert.deepEqual(currentColors(), BLUE);
  await music.next();
  await flush();
  assert.deepEqual(currentColors(), RED);
  assert.ok(screen);
});

test('an album with no UltraBlurColors leaves the current backdrop colour', async () => {
  useAmbience(RED).restore(); // the screen below it
  const { screen } = await open();
  await flush();
  screen.ambience.restore();
  assert.deepEqual(currentColors(), RED);
});

test('a track change under another screen does not repaint the backdrop; the colours show when the screen returns', async () => {
  const { screen } = await open({ n: 3, albumOf: i => (i === 0 ? 'A' : 'B'), colors: { A: BLUE, B: RED } });
  await flush();
  const above = { el: new FakeEl('div') };
  router.push(above);
  useAmbience(BLUE).restore(); // what the screen on top shows
  await music.next();
  await flush();
  assert.deepEqual(currentColors(), BLUE);
  router.back();
  assert.deepEqual(currentColors(), RED);
  assert.equal(router.top(), screen);
});

test('when playback stops the screen closes and the screen below shows again', async () => {
  const { screen } = await open();
  music.stop();
  assert.notEqual(router.top(), screen);
});

test('a stop while another screen is on top closes nothing', async () => {
  const { screen } = await open();
  const above = { el: new FakeEl('div') };
  router.push(above);
  music.stop();
  assert.equal(router.top(), above);
  assert.ok(screen);
});

test('when the queue shrinks under the focused row, focus stays on the last row and Enter jumps to it', async () => {
  const { screen, audio } = await open({ n: 3 });
  screen.onKey('down');
  screen.onKey('down'); // Track 3, the last row
  await audio.listener.onEnd(); // Track 2 plays; Up next holds Track 3 only
  assert.equal(focused(screen), 'Track 3');
  screen.onKey('enter');
  assert.equal(music.current().title, 'Track 3');
});

test('when Up next empties under the list, focus returns to the buttons', async () => {
  const { screen, audio } = await open({ n: 2 });
  screen.onKey('down'); // Track 2
  await audio.listener.onEnd(); // Track 2 plays; nothing is left
  assert.equal(focused(screen), 'Pause');
  screen.onKey('down');
  assert.equal(focused(screen), 'Pause');
});

test('"Playing from" is empty when the album has no title', async () => {
  const { screen } = await open({ album: { ratingKey: '32270' } });
  assert.equal(text(screen, 'np-from'), '');
});

test('the seek bar shows 0:00 and the track length at the start', async () => {
  const { screen } = await open();
  assert.equal(text(screen, 'np-elapsed'), '0:00');
  assert.equal(text(screen, 'np-total'), '3:41');
  assert.equal(screen.el.find('np-bar-fill').style.transform, 'scaleX(0)');
});

test('while shown the seek bar follows the player position every half second', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { screen, audio } = await open();
  audio.now = 72000;
  t.mock.timers.tick(500);
  assert.equal(text(screen, 'np-elapsed'), '1:12');
  const fill = Number(/scaleX\(([\d.]+)\)/.exec(screen.el.find('np-bar-fill').style.transform)[1]);
  assert.ok(Math.abs(fill - 0.3258) < 0.0005, 'fill ' + fill);
});

test('a hidden screen stops reading the position', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { screen, audio } = await open();
  router.push({ el: new FakeEl('div') }); // hides now-playing
  audio.now = 72000;
  t.mock.timers.tick(2000);
  assert.equal(text(screen, 'np-elapsed'), '0:00');
});

test('a destroyed screen stops reading the position and no longer hears the session', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { screen, audio } = await open();
  router.back();
  audio.now = 72000;
  t.mock.timers.tick(2000);
  music.pause();
  assert.equal(text(screen, 'np-elapsed'), '0:00');
  assert.equal(screen.el.all('np-button')[1].getAttribute('aria-label'), 'Pause');
});

const toStar = screen => {
  for (let i = 0; i < 4; i++) screen.onKey('right');
};

test('the Star button shows the current rating of the track on open', async () => {
  const { screen } = await open({ userRating: 6 });
  assert.equal(button(screen, 5).textContent, '★★★☆☆');
  assert.equal(button(screen, 5).getAttribute('aria-label'), 'Rating: 3 of 5 stars');
});

test('Enter on Star starts rating; Right and Left set 1 to 5 stars without wrapping; Enter sends the rating', async () => {
  const { screen, rates } = await open();
  toStar(screen);
  screen.onKey('enter');
  assert.equal(button(screen, 5).textContent, '★☆☆☆☆');
  screen.onKey('left');
  assert.equal(button(screen, 5).textContent, '★☆☆☆☆');
  for (let i = 0; i < 6; i++) screen.onKey('right');
  assert.equal(button(screen, 5).textContent, '★★★★★');
  assert.deepEqual(rates, []);
  screen.onKey('enter');
  await flush();
  assert.deepEqual(rates, ['10']);
  assert.equal(button(screen, 5).getAttribute('aria-label'), 'Rating: 5 of 5 stars');
  screen.onKey('left'); // rating is over: Left moves focus to Repeat
  assert.equal(focused(screen), 'Repeat');
});

test('Back while rating keeps the old rating, sends nothing and stays on now-playing', async () => {
  const { screen, rates } = await open({ userRating: 4 });
  toStar(screen);
  screen.onKey('enter');
  screen.onKey('right');
  assert.equal(screen.onKey('back'), true);
  assert.equal(button(screen, 5).textContent, '★★☆☆☆');
  assert.deepEqual(rates, []);
});

test('a rating the server refuses shows an error and the old rating', async () => {
  const { screen, rates } = await open({ userRating: 4, rate: 500 });
  toStar(screen);
  screen.onKey('enter');
  screen.onKey('right');
  screen.onKey('right');
  screen.onKey('enter');
  await flush();
  assert.deepEqual(rates, ['8']);
  assert.equal(button(screen, 5).textContent, '★★☆☆☆');
  assert.equal(text(screen, 'np-note'), "Couldn't save the rating");
});

test('a rating draft started on one track ends when the next track starts; Enter then rates nothing', async () => {
  const { screen, audio, rates } = await open();
  toStar(screen);
  screen.onKey('enter');
  screen.onKey('right');
  await audio.listener.onEnd(); // Track 2 starts
  await flush();
  assert.equal(button(screen, 5).textContent, '☆☆☆☆☆');
  screen.onKey('enter'); // starts a new draft for Track 2
  assert.deepEqual(rates, []);
});

test('a rating that saves after a refused one clears the error note', async () => {
  const { screen } = await open({ rate: 500 });
  toStar(screen);
  screen.onKey('enter');
  screen.onKey('enter');
  await flush();
  assert.equal(text(screen, 'np-note'), "Couldn't save the rating");
  screen.onKey('enter');
  assert.equal(text(screen, 'np-note'), ''); // a new draft clears it
});

test('a refusal that arrives after the track changed shows no note under the new track', async () => {
  const { screen, audio } = await open({ rate: 500 });
  toStar(screen);
  screen.onKey('enter');
  screen.onKey('enter'); // the rating request is on its way
  await audio.listener.onEnd(); // Track 2 starts before the refusal lands
  await flush();
  assert.equal(text(screen, 'np-note'), '');
});

test('after a playback error now-playing shows "Can\'t play on this device" over the next track', async () => {
  const { screen, audio } = await open();
  audio.listener.onError('decode failed');
  await flush();
  assert.equal(text(screen, 'np-title'), 'Track 2');
  assert.equal(text(screen, 'np-note'), "Can't play on this device");
});

test('for a station, Shuffle and Repeat are hidden and focus skips them', async () => {
  const { screen } = await open({ kind: 'station', album: { key: '/library/sections/5/stations/1', title: 'Library Radio', radio: '1' } });
  assert.ok(button(screen, 3).classList.contains('hidden'));
  assert.ok(button(screen, 4).classList.contains('hidden'));
  screen.onKey('right');
  screen.onKey('right');
  assert.equal(focused(screen), 'Rating: not rated');
  screen.onKey('left');
  assert.equal(focused(screen), 'Next');
});

test('a queue of one track from Search shows no "Playing from"', async () => {
  const { screen } = await open({ kind: 'track', album: { ratingKey: '501', title: 'Track 1', type: 'track' } });
  assert.equal(text(screen, 'np-from'), '');
});

const twoDiscs = [{ parentIndex: 1 }, { parentIndex: 2 }];

test('an album queue numbers Up next rows by track number', async () => {
  const { screen } = await open({ n: 4, children: () => [{ parentIndex: 1 }] });
  await flush();
  assert.deepEqual(numbers(screen), ['2', '3', '4']);
});

test('a multi-disc album numbers Up next rows disc-track once the children reply arrives', async () => {
  const { screen } = await open({ n: 4, discOf: i => (i < 2 ? 1 : 2), children: () => twoDiscs });
  assert.deepEqual(numbers(screen), ['2', '3', '4']); // until the reply: the plain track number
  await flush();
  assert.deepEqual(numbers(screen), ['1-02', '2-03', '2-04']);
});

test('Up next keeps plain track numbers when the children request fails', async () => {
  const { screen } = await open({ n: 4, discOf: i => (i < 2 ? 1 : 2), children: () => new Error('down') });
  await flush();
  assert.deepEqual(numbers(screen), ['2', '3', '4']);
});

test('an album queue asks for the album tracks once, not per track change', async () => {
  const { screen, childrenAsked } = await open({ n: 6, children: () => twoDiscs });
  await flush();
  await music.next();
  await flush();
  assert.deepEqual(childrenAsked, [ITEM.parentRatingKey]);
  assert.equal(numbers(screen)[0], '1-03');
});

test('a playlist queue numbers rows by list position and asks nothing', async () => {
  const { screen, childrenAsked } = await open({
    n: 4,
    kind: 'playlist',
    album: { ratingKey: '9', type: 'playlist', title: 'Mix' },
    children: () => twoDiscs,
  });
  await flush();
  assert.deepEqual(numbers(screen), ['1', '2', '3']);
  assert.deepEqual(childrenAsked, []);
});

test('a shuffled album queue shows each track its own number', async () => {
  const { screen } = await open({ n: 4, children: () => [{ parentIndex: 1 }] });
  await music.toggleShuffle();
  await flush();
  assert.deepEqual(numbers(screen), ['4', '3', '2']);
});

test('Enter on Pause while another source loads cancels that play, as a page Play button does', async () => {
  const { screen } = await open();
  const other = music.play({ kind: 'album', item: { ratingKey: '999', title: 'Other' } });
  assert.equal(music.state(), 'loading');
  assert.equal(button(screen, 1).getAttribute('aria-label'), 'Pause');
  screen.onKey('enter');
  assert.equal(music.state(), 'stopped');
  await other;
  assert.equal(music.state(), 'stopped');
});
