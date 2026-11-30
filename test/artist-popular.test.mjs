import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { after, afterEach, test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

const dom = installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic, music } = await import('../app/js/music/session.js');
const { playAlbum } = await import('./play-album.mjs');
const { ArtistScreen } = await import('../app/js/screens/artist.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');
const { initInput, inject } = await import('../app/js/input.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const flush = () => new Promise(resolve => setImmediate(resolve));
const fixture = name => JSON.parse(readFileSync(new URL('./fixtures/music/' + name, import.meta.url), 'utf8'));
const ITEM = fixture('play-queue-artist.json').MediaContainer.Metadata[0];

const FX = 'artist-album/';
const SP = { ratingKey: '30087', type: 'artist', title: 'Smashing Pumpkins', thumb: '/library/metadata/30087/thumb/1795836640' };
const CW = { ratingKey: '26788', type: 'artist', title: 'Chelsea Wolfe', thumb: '/library/metadata/26788/thumb/1' };
const BS = { ratingKey: '25444', type: 'artist', title: 'Black Sabbath', thumb: '/library/metadata/25444/thumb/1' };
const AG = { ratingKey: '21776', type: 'artist', title: 'AGONICA', thumb: '' };
const SLUG = { 30087: 'smashing-pumpkins', 26788: 'chelsea-wolfe', 21776: 'agonica', 25444: 'black-sabbath' };
const ID_SHIFT = 1000;

// Plex behind fetch, answering with the ticket 01 probe responses (test/fixtures/music/README.md).
// `edit(name, container)` may change the container of a fixture before it is sent; `fail` lists fixture names that answer 404.
// `gateAlbums` is a promise that every albums call (type 9) waits for.
function fakePlex({ edit = (_name, mc) => mc, fail = [], gateAlbums } = {}) {
  const calls = [];
  const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    const params = Object.fromEntries(u.searchParams);
    calls.push({ method: init.method || 'GET', path: u.pathname, params });
    if (init.method === 'POST' && u.pathname === '/playQueues') {
      const items = [{ ...ITEM, playQueueItemID: 3000 }];
      return reply({ playQueueID: 99, playQueueSelectedItemID: 3000, Metadata: items });
    }
    let name = null;
    const detail = u.pathname.match(/^\/library\/metadata\/(\d+)$/);
    if (detail) name = SLUG[detail[1]] ? SLUG[detail[1]] + '-detail.json' : 'album-' + detail[1] + '-detail.json';
    const children = u.pathname.match(/^\/library\/metadata\/(\d+)\/children$/);
    if (children) name = 'album-' + children[1] + '-tracks.json';
    const tagList = u.pathname.match(/^\/library\/sections\/5\/(format|subformat)$/);
    if (tagList && params.type === '9') name = 'tags-' + tagList[1] + '.json';
    const artist = SLUG[params['artist.id']];
    if (u.pathname === '/library/sections/5/all' && artist) {
      if (params.type === '10' && params.sort === 'ratingCount:desc') name = artist + '-popular.json';
      if (params.type === '10' && params.sort === 'viewCount:desc') name = artist + '-most-played.json';
      if (params.type === '9') {
        const kind = params.format ? 'format' : params.subformat ? 'subformat' : '';
        if (!kind) name = artist + '-albums.json';
        else {
          const tags = fixture(FX + 'tags-' + kind + '.json').MediaContainer.Directory;
          const tag = tags.find(d => Number(d.key) + ID_SHIFT === Number(params[kind]));
          if (tag) name = artist + '-albums-' + kind + '-' + tag.title.toLowerCase() + '.json';
        }
      }
    }
    if (!name || fail.includes(name) || !existsSync(new URL('./fixtures/music/' + FX + name, import.meta.url)))
      return { ok: false, status: 404, text: async () => '' };
    if (gateAlbums && params.type === '9') await gateAlbums;
    const body = fixture(FX + name).MediaContainer;
    if (tagList) {
      for (const d of body.Directory) d.key = String(Number(d.key) + ID_SHIFT);
    }
    return reply(edit(name, body));
  };
  return calls;
}
function startRouter() {
  const root = {
    appendChild(el) {
      el.parentNode = this;
    },
    removeChild(el) {
      el.parentNode = null;
    },
  };
  router.init(root, null);
  initInput({ document: globalThis.document, raf: cb => cb() });
}
const reset = () => {
  startRouter();
  router.reset({ el: new FakeEl('div') });
};
afterEach(reset);
after(reset);

// Opens the artist page on the router, so inject() reaches it.
async function open(artist = SP, plex = {}) {
  const calls = fakePlex(plex);
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  session.userId = 7;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: () => ({ open() {}, stop() {}, pause() {}, resume() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
  const screen = ArtistScreen(artist);
  await flush();
  startRouter();
  router.reset({ el: new FakeEl('div') });
  router.push(screen);
  return { screen, calls };
}
const post = calls => calls.find(c => c.method === 'POST');

test('Down, Down, OK from the page start plays the top popular track: an artist queue that starts at that track', async () => {
  const { calls } = await open(SP);
  inject('down');
  inject('down');
  inject('enter');
  await flush();
  assert.equal(post(calls).params.uri, 'server://m1/com.plexapp.plugins.library/library/metadata/30087');
  assert.equal(post(calls).params.key, '/library/metadata/30153'); // "1979", first of smashing-pumpkins-popular.json
});

const css = readFileSync(new URL('../app/css/app.css', import.meta.url), 'utf8');
// The declarations of the one rule whose selector list is exactly `selector`.
const rule = selector => {
  const m = css.match(new RegExp('(?:^|\\n)' + selector.replace(/[.]/g, '\\.') + ' \\{([^}]*)\\}'));
  assert.ok(m, 'no CSS rule for ' + selector);
  return m[1];
};
const rows = screen => screen.el.all('pop-row');
const text = (row, cls) => row.find(cls).textContent;
const labels = screen => screen.el.all('pop-label').map(l => l.textContent);
// Every row of the open Popular list, top to bottom: Down walks the list and each step collects the rows that are filled.
function readList(screen, steps = 300) {
  const seen = new Map();
  const collect = () => {
    for (const row of screen.el.all('pop-row')) {
      if (row.style.visibility === 'hidden') continue;
      const y = Number(row.style.transform.match(/translateY\((\d+)px\)/)[1]);
      seen.set(y, [text(row, 'pop-title'), text(row, 'pop-album'), text(row, 'pop-year'), text(row, 'pop-count')]);
    }
  };
  collect();
  for (let i = 0; i < steps; i++) {
    inject('down');
    collect();
  }
  return [...seen.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
}
const nodes = () => dom.created();
const toContent = () => {
  inject('down');
  inject('down');
};

test('a track row is one line, 84 px high: title left; album and year right, the album cut with an ellipsis', async () => {
  const { screen } = await open(SP);
  const first = rows(screen)[0];
  assert.deepEqual(
    [text(first, 'pop-title'), text(first, 'pop-album'), text(first, 'pop-year')],
    ['1979', 'Rotten Apples: Greatest Hits', '2001'],
  );
  assert.match(rule('.pop-row'), /height: 84px/);
  assert.match(rule('.pop-row'), /white-space: nowrap/);
  assert.match(rule('.pop-album'), /text-overflow: ellipsis/);
  assert.match(rule('.pop-album'), /overflow: hidden/);
  assert.equal(first.all('pop-num').length + first.all('pop-bar').length + first.all('pop-time').length, 0);
});

test('a long album name stays whole in the row, for the CSS to cut', async () => {
  const { screen } = await open(BS);
  toContent();
  const long = readList(screen)
    .map(r => r[1])
    .find(t => t.startsWith('We Sold Our Soul'));
  assert.equal(long, "We Sold Our Soul For Rock 'N' Roll [1986, CCSCD 249]");
});

test('Most played follows Popular, each with a small label; its rows show the play count and Popular rows show none', async () => {
  const { screen } = await open(SP);
  assert.deepEqual(labels(screen).slice(0, 2), ['Popular', 'Most played']);
  toContent();
  const all = readList(screen);
  assert.equal(all.length, 20 + 98); // 20 popular tracks, then 98 titles of the 100 most played rows
  assert.equal(all[0][3], '');
  assert.deepEqual(all.slice(20, 22), [
    ['The Everlasting Gaze', 'MACHINA/the machines of God', '2000', '9'],
    ['Stand Inside Your Love', 'MACHINA/the machines of God', '2000', '7'],
  ]);
});

test('Most played lists each title once: a song on several albums (Black Sabbath) shows 15 titles', async () => {
  const { screen } = await open(BS);
  toContent();
  const most = readList(screen).filter(r => r[3] !== '');
  assert.equal(most.length, 15);
  assert.equal(most.filter(r => r[0] === 'Sabbath Bloody Sabbath').length, 1);
  assert.equal(most.find(r => r[0] === 'Sabbath Bloody Sabbath')[3], '27');
});

// The Popular list's focus stops: the track rows, then the card.
const down = n => {
  for (let i = 0; i < n; i++) inject('down');
};
const card = screen => screen.el.find('pop-card');

test('the latest release card follows the lists; it shows the newest album by date (Oceania, 2012) and OK opens its page', async () => {
  const { screen } = await open(SP);
  assert.deepEqual(labels(screen), ['Popular', 'Most played', 'Latest release']);
  assert.equal(card(screen).find('tile-cap').textContent, 'Oceania');
  toContent();
  down(20 + 98); // past every track row, onto the card
  assert.equal(card(screen).classList.contains('focus'), true);
  inject('enter');
  assert.equal(router.top().name, 'album');
  assert.equal(router.top().el.find('album-title').textContent, 'Oceania');
});

test('with the same date the newer year wins; an album with no date is oldest', async () => {
  const dated = (key, date, year) => ({
    ratingKey: key,
    key: '/library/metadata/' + key,
    type: 'album',
    title: 'A' + key,
    originallyAvailableAt: date,
    year,
  });
  const edit = (name, mc) => {
    if (name === 'chelsea-wolfe-albums.json')
      mc.Metadata = [dated('1', '2020-05-05', 2020), dated('2', '2020-05-05', 2021), dated('3', undefined, 2030)];
    return mc;
  };
  const { screen } = await open(CW, { edit });
  assert.equal(card(screen).find('tile-cap').textContent, 'A2');
});

const tabLabels = screen => screen.el.all('artist-tab').map(t => t.getAttribute('aria-label'));

test('AGONICA has no popular tracks: Most played comes first with its label, then the card; the albums tab stays', async () => {
  const { screen } = await open(AG);
  assert.deepEqual(labels(screen), ['Most played', 'Latest release']);
  assert.deepEqual(tabLabels(screen), ['Popular', 'Albums']);
  toContent();
  assert.deepEqual(readList(screen, 3), [['Nothing To No One', 'The Final Resistance ( A Tribute To Dark Tranquillity )', '2013', '1']]);
  assert.equal(rows(screen).filter(r => r.style.visibility !== 'hidden').length, 1);
});

test('the Popular tab is hidden when there are no popular tracks, no plays and no albums; Down from Play goes nowhere', async () => {
  const fail = ['agonica-popular.json', 'agonica-most-played.json', 'agonica-albums.json'];
  const { screen } = await open(AG, { fail });
  assert.deepEqual(tabLabels(screen), []);
  inject('down');
  assert.equal(
    screen.el
      .all('focus')
      .map(e => e.getAttribute('aria-label'))
      .join(),
    'Play',
  );
});

test('Popular shows as the first tab while the albums are still being typed', async () => {
  let release;
  const gateAlbums = new Promise(resolve => {
    release = resolve;
  });
  const { screen } = await open(SP, { gateAlbums });
  // Each tab shows when its own data lands. This fake has no similar artists, so Similar holds the detail's names.
  assert.deepEqual(tabLabels(screen), ['Popular', 'Similar', 'About']);
  release();
  await flush();
  const after = tabLabels(screen);
  assert.deepEqual([after[0], after[1], after[after.length - 1]], ['Popular', 'Albums', 'About']);
});

test('118 track rows use a small pool of row elements, and scrolling moves them by transform and makes no DOM node', async () => {
  const { screen } = await open(SP);
  assert.equal(rows(screen).length < 12, true);
  toContent();
  const track = screen.el.find('pop-track');
  const before = track.style.transform;
  const made = nodes();
  down(60);
  assert.notEqual(track.style.transform, before);
  assert.match(track.style.transform, /^translateY\(-\d+px\)$/);
  assert.equal(nodes(), made);
  assert.equal(rows(screen).length < 12, true);
});

test('after scrolling, the focused row holds the focused track: 24 Downs from the first row reach the fifth Most played title', async () => {
  const { screen } = await open(SP);
  toContent();
  down(24); // 20 popular rows, then Most played
  const focus = rows(screen).filter(r => r.classList.contains('focus'));
  assert.equal(focus.length, 1);
  assert.equal(text(focus[0], 'pop-title'), 'I of the Mourning');
});

test('the latest release card shows the note mark while that album plays, also when paused, and not after Stop', async () => {
  const { screen } = await open(SP);
  const noteOn = () => card(screen).find('tile-note').classList.contains('on');
  assert.equal(noteOn(), false);
  await playAlbum(music, '30163'); // Oceania
  assert.equal(noteOn(), true);
  music.pause();
  assert.equal(noteOn(), true);
  await playAlbum(music, '30246'); // Adore
  assert.equal(noteOn(), false);
  await playAlbum(music, '30163');
  music.stop();
  assert.equal(noteOn(), false);
});
