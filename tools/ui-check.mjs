// Quick browser check of one UI flow. Not a test suite: nothing runs it in check.sh.
//   node tools/ui-check.mjs <scenario> [port]       run on the host; needs `pnpm install` for playwright
//   node tools/ui-check.mjs users 8091
//
// It builds the app (dev build, no skip-login) in the dev container, serves build/app, opens headless
// Chromium at 1920x1080 with a fake account token, answers plex.tv and the server from the fixtures
// below, presses keys, and prints one PASS or FAIL line per expectation. Screenshots go to
// build/ui-check/<scenario>/. Any request that no fixture answers is aborted and reported, so a
// scenario can never reach the real plex.tv.
//
// To add a scenario, add a function to `scenarios` and, if it needs other plex.tv answers, pass
// fixture overrides to `t.open(...)`.
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const APP = join(ROOT, 'build/app');
const [scenarioName, portArg] = process.argv.slice(2);
const PORT = Number(portArg) || 8091;

// --- fixtures: small copies of the shapes in project/users-ratings/issues/01-live-plex-checks.md ---

const ACCOUNT_TOKEN = 'ACCOUNT-TOKEN';
const SERVER_URL = 'http://10.0.0.2:32400';

// Chris, Sam, Mia, Leo are the four fixture users. Chris and Leo are protected; Mia and Leo restricted.
const HOME_USERS = {
  id: 1,
  name: "example's home",
  users: [
    { id: 11, title: 'Chris', thumb: '', restricted: false, protected: true, pin: 'HASH' },
    { id: 12, title: 'Sam', thumb: '', restricted: false, protected: false },
    { id: 13, title: 'Mia', thumb: '', restricted: true, protected: false },
    { id: 14, title: 'Leo', thumb: '', restricted: true, protected: true, pin: 'HASH' },
  ],
};

// A 1x1 PNG for every poster request.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

const PIN = '1234';
const PROTECTED = new Set(['11', '14']);

const switchXml = id =>
  `<?xml version="1.0" encoding="UTF-8"?><user id="${id}" title="x" authenticationToken="USER-TOKEN-${id}" authToken="USER-TOKEN-${id}">` +
  '<providers><provider authenticationToken="DECOY"/></providers></user>';

const RESOURCES = [
  {
    name: 'Home',
    provides: 'server',
    clientIdentifier: 'srv1',
    accessToken: 'SERVER-TOKEN',
    owned: true,
    connections: [
      { protocol: 'http', address: '10.0.0.2', port: 32400, uri: 'https://10-0-0-2.hash.plex.direct:32400', local: true, relay: false },
    ],
  },
];

/** Answers for plex.tv and the server. `fixture(url, method)` returns { status, body, type } or null. */
// The first test album holds two 2 s tracks. Each track file is the same generated WAV.
const ALBUM_TRACKS = [1, 2].map(n => ({
  type: 'track',
  ratingKey: String(3000 + n),
  key: '/library/metadata/' + (3000 + n),
  parentRatingKey: '2001',
  title: 'Test Track ' + n,
  grandparentTitle: 'Test Artist One',
  index: n,
  parentIndex: 1,
  duration: 2000,
  Media: [{ audioCodec: 'pcm', container: 'wav', Part: [{ key: '/library/parts/' + n + '/track.wav' }] }],
}));

// One audio playlist; its tracks are the album's two.
const PLAYLISTS = [
  {
    ratingKey: '9001',
    type: 'playlist',
    playlistType: 'audio',
    title: 'Test Playlist',
    leafCount: 2,
    composite: '/playlists/9001/composite/1',
  },
];

// A quiet 440 Hz tone: 8 kHz, mono, 16-bit PCM.
function wav(seconds) {
  const rate = 8000;
  const n = rate * seconds;
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(1000 * Math.sin((2 * Math.PI * 440 * i) / rate)), 44 + i * 2);
  return b;
}
const WAV_2S = wav(2);

function defaultFixtures(overrides = {}) {
  let genreFailures = 1; // The first genre list request fails: the library scenario checks the retry.
  return (url, method) => {
    const path = url.pathname;
    if (overrides.homeUsers !== undefined && path === '/api/v2/home/users') return overrides.homeUsers;
    if (path === '/api/v2/home/users') return { status: 200, body: JSON.stringify(HOME_USERS) };
    const sw = /^\/api\/home\/users\/(\d+)\/switch$/.exec(path);
    // The right PIN is 1234. Any other PIN on a protected user gets plex.tv's wrong-PIN answer.
    const wrongPin = sw && PROTECTED.has(sw[1]) && url.searchParams.get('pin') !== PIN;
    if (wrongPin && method === 'POST') {
      return { status: 401, body: '<Response code="401" status="Invalid PIN"/>', type: 'application/xml' };
    }
    if (sw && method === 'POST') return { status: 201, body: switchXml(sw[1]), type: 'application/xml' };
    if (path === '/api/v2/resources') return { status: 200, body: JSON.stringify(RESOURCES) };
    if (url.origin === SERVER_URL) {
      if (path === '/identity') return { status: 200, body: '{"MediaContainer":{"machineIdentifier":"srv1"}}' };
      if (overrides.music) {
        const file = name => ({ status: 200, body: readFileSync(join(ROOT, 'test/fixtures/music', name), 'utf8') });
        if (path === '/library/sections') return file('sections.json');
        if (path === '/hubs') return file('hubs.json');
        if (path === '/hubs/sections/5') return file('section-hubs.json');
        if (path === '/library/sections/5/all') {
          // A genre filter on Albums keeps the first test album only.
          if (url.searchParams.get('genre')) {
            const body = JSON.parse(file('albums.json').body);
            const kept = body.MediaContainer.Metadata.slice(0, 1);
            return {
              status: 200,
              body: JSON.stringify({ MediaContainer: { ...body.MediaContainer, size: 1, totalSize: 1, Metadata: kept } }),
            };
          }
          // The artist page: its albums by `artist.id`, and no popular or most played tracks.
          if (url.searchParams.get('type') === '10') return { status: 200, body: '{"MediaContainer":{"size":0,"totalSize":0}}' };
          const artistId = url.searchParams.get('artist.id');
          if (artistId) {
            const body = JSON.parse(file('albums.json').body);
            const kept = body.MediaContainer.Metadata.filter(a => a.parentRatingKey === artistId);
            return {
              status: 200,
              body: JSON.stringify({
                MediaContainer: { ...body.MediaContainer, size: kept.length, totalSize: kept.length, Metadata: kept },
              }),
            };
          }
          return file(url.searchParams.get('type') === '8' ? 'artists.json' : 'albums.json');
        }
        // The Albums and Artists libraries: a letter index and the filter value lists.
        if (path === '/library/sections/5/firstCharacter')
          return { status: 200, body: JSON.stringify({ MediaContainer: { Directory: [{ title: 'T', size: 3 }] } }) };
        if (/^\/library\/sections\/5\/(genre|style|mood|decade|country)$/.test(path))
          return file(url.searchParams.get('type') === '8' ? 'library-genre-artists.json' : 'library-genre-albums.json');
        // The artist page's album type tags: the test albums carry none.
        if (/^\/library\/sections\/5\/(format|subformat)$/.test(path)) return { status: 200, body: '{"MediaContainer":{"size":0}}' };
        // Now-playing reads the album's colours from its metadata.
        if (path === '/library/metadata/2001') {
          const colors = { topLeft: '0a1a4f', topRight: '10286e', bottomLeft: '050b26', bottomRight: '081a3d' };
          const album = { ratingKey: '2001', type: 'album', UltraBlurColors: colors };
          return { status: 200, body: JSON.stringify({ MediaContainer: { Metadata: [album] } }) };
        }
        // The artist page reads the artist's library section from its detail, and finds no similar artists.
        if (path === '/library/metadata/1001') {
          const artist = JSON.parse(file('artists.json').body).MediaContainer.Metadata.find(a => a.ratingKey === '1001');
          return { status: 200, body: JSON.stringify({ MediaContainer: { Metadata: [{ ...artist, librarySectionID: 5 }] } }) };
        }
        if (path === '/library/metadata/1001/similar') return { status: 200, body: '{"MediaContainer":{"size":0}}' };
        if (path === '/library/metadata/2001/children')
          return { status: 200, body: JSON.stringify({ MediaContainer: { Metadata: ALBUM_TRACKS } }) };
        if (path === '/library/metadata/1001/children') {
          const albums = JSON.parse(file('albums.json').body).MediaContainer.Metadata.filter(a => a.parentRatingKey === '1001');
          return { status: 200, body: JSON.stringify({ MediaContainer: { Metadata: albums } }) };
        }
        if (path === '/playlists')
          return { status: 200, body: JSON.stringify({ MediaContainer: { size: 1, totalSize: 1, Metadata: PLAYLISTS } }) };
        if (path === '/playlists/9001/items')
          return { status: 200, body: JSON.stringify({ MediaContainer: { size: 2, Metadata: ALBUM_TRACKS } }) };
        if (path === '/playQueues' && method === 'POST') {
          const items = ALBUM_TRACKS.map((tr, i) => ({ ...tr, playQueueItemID: 900 + i }));
          return {
            status: 200,
            body: JSON.stringify({ MediaContainer: { playQueueID: 9, playQueueSelectedItemID: 900, Metadata: items } }),
          };
        }
        // Shuffle and unshuffle answer a window around the selected item (probe.md row 8).
        const reorder = /^\/playQueues\/9\/(shuffle|unshuffle)$/.exec(path);
        if (reorder && method === 'PUT') {
          const on = reorder[1] === 'shuffle';
          const items = ALBUM_TRACKS.map((tr, i) => ({ ...tr, playQueueItemID: 900 + i }));
          const mc = { playQueueID: 9, playQueueSelectedItemID: 900, playQueueShuffled: on, Metadata: items };
          return { status: 200, body: JSON.stringify({ MediaContainer: mc }) };
        }
        // After a shuffle the session reads the window around the track that plays.
        if (path === '/playQueues/9' && method === 'GET') {
          const items = ALBUM_TRACKS.map((tr, i) => ({ ...tr, playQueueItemID: 900 + i }));
          return {
            status: 200,
            body: JSON.stringify({ MediaContainer: { playQueueID: 9, playQueueSelectedItemID: 900, Metadata: items } }),
          };
        }
        if (path === '/:/timeline' && method === 'POST') return file('timeline-ignored.json');
        if (path === '/:/scrobble' && method === 'PUT') return { status: 200, body: '', type: 'text/html' };
        if (path === '/:/rate' && method === 'PUT') return { status: 200, body: '', type: 'text/html' };
        // Search: an Albums hub with the first test album, and a mood hub the app drops.
        if (path === '/hubs/search') {
          const album = JSON.parse(file('albums.json').body).MediaContainer.Metadata.find(a => a.ratingKey === '2001');
          const Hub = [
            { hubIdentifier: 'album', title: 'Albums', type: 'album', size: 1, Metadata: [album] },
            { hubIdentifier: 'mood', title: 'Moods', type: 'mood', size: 1, Metadata: [{ type: 'mood', title: 'Rowdy' }] },
          ];
          return { status: 200, body: JSON.stringify({ MediaContainer: { size: 2, Hub } }) };
        }
        if (/^\/library\/parts\/\d+\/track\.wav$/.test(path)) return { status: 200, body: WAV_2S, type: 'audio/wav' };
      }
      if (path === '/library/sections') return { status: 200, body: '{"MediaContainer":{"Directory":[]}}' };
      if (path === '/hubs') return { status: 200, body: '{"MediaContainer":{"Hub":[]}}' };
      if (path === '/library/sections/1/all') {
        // Unwatched only matches nothing in this fake library.
        const file = url.searchParams.get('unwatched') === '1' ? 'items-empty.json' : 'items-filtered.json';
        return { status: 200, body: readFileSync(join(ROOT, 'test/fixtures/library-filters', file), 'utf8') };
      }
      if (path === '/library/sections/1/firstCharacter') {
        return { status: 200, body: readFileSync(join(ROOT, 'test/fixtures/library-filters/first-characters.json'), 'utf8') };
      }
      const list = /^\/library\/sections\/1\/(genre|contentRating|collection)$/.exec(path);
      if (list) {
        if (list[1] === 'genre' && genreFailures-- > 0) return { status: 500, body: '{}' };
        const file = { genre: 'genre-list.json', contentRating: 'content-rating-list.json', collection: 'collection-list.json' }[list[1]];
        return { status: 200, body: readFileSync(join(ROOT, 'test/fixtures/library-filters', file), 'utf8') };
      }
      if (path === '/photo/:/transcode') return { status: 200, body: PNG, type: 'image/png' };
    }
    return null;
  };
}

// --- harness ---

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.xml': 'text/xml',
};

function serveApp() {
  const server = createServer((req, res) => {
    const rel = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    let file = join(APP, rel);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!file.startsWith(APP) || !existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

function build() {
  if (process.env.UI_CHECK_NO_BUILD === '1') return;
  console.log('Building a dev build in the dev container (UI_CHECK_NO_BUILD=1 skips this)...');
  // Empty values win over the env file, so the build never skips sign-in and has no dev host.
  const r = spawnSync(
    join(ROOT, 'scripts/dev.sh'),
    ['env', 'DEV_SKIP_LOGIN=', 'PLEX_SERVER_URL=', 'DEV_HOST=', './scripts/build.sh', '--dev'],
    { cwd: ROOT, stdio: 'inherit' },
  );
  if (r.status !== 0) {
    console.error('Build failed.');
    process.exit(2);
  }
}

let failures = 0;

async function main() {
  if (!scenarios[scenarioName]) {
    console.error('Usage: node tools/ui-check.mjs <scenario> [port]\nScenarios: ' + Object.keys(scenarios).join(', '));
    process.exit(2);
  }
  build();
  const shotDir = join(ROOT, 'build/ui-check', scenarioName);
  rmSync(shotDir, { recursive: true, force: true });
  mkdirSync(shotDir, { recursive: true });
  const server = await serveApp();
  const browser = await chromium.launch();
  const unanswered = [];
  let shotCount = 0;

  const t = {
    page: /** @type {import('playwright').Page} */ (null),
    expect(name, ok) {
      if (!ok) failures++;
      console.log((ok ? 'PASS ' : 'FAIL ') + name);
    },
    /** Waits until `fn` (run in the page) is truthy, up to 3 s. Returns whether it became truthy. */
    async until(fn, arg) {
      try {
        await t.page.waitForFunction(fn, arg, { timeout: 3000 });
        return true;
      } catch (e) {
        return false;
      }
    },
    async text(selector) {
      const el = await t.page.$(selector);
      return el ? ((await el.textContent()) || '').trim() : null;
    },
    async press(key) {
      await t.page.keyboard.press(key);
    },
    /** Records the path and query of every request the app sends to the server. */
    watchServer() {
      const seen = [];
      t.page.on('request', r => {
        const u = new URL(r.url());
        if (u.origin === SERVER_URL) seen.push(u.pathname + u.search);
      });
      return seen;
    },
    async shot(name) {
      await t.page.evaluate(() => document.fonts.ready);
      await t.page.waitForTimeout(300); // let the focus transition end
      const file = join(shotDir, String(++shotCount).padStart(2, '0') + '-' + name + '.png');
      await t.page.screenshot({ path: file });
    },
    /**
     * Opens the app with an account token saved, as a restored sign-in.
     * @param {{ homeUsers?: { status?: number, body?: string, abort?: boolean }, music?: boolean }} [options]
     */
    async open(options = {}) {
      const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      t.page = page;
      page.on('console', m => m.type() === 'error' && console.log('  console error: ' + m.text()));
      page.on('pageerror', e => console.log('  page error: ' + e.message));
      await context.addInitScript(token => {
        localStorage.setItem('ss.token', JSON.stringify(token));
        localStorage.setItem('ss.clientId', JSON.stringify('ui-check-client'));
        localStorage.setItem('ss.hud', 'false'); // no perf overlay in screenshots
      }, ACCOUNT_TOKEN);
      const fixture = defaultFixtures(options);
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      // Routes added later win, so the catch-all goes first.
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin === 'http://127.0.0.1:' + PORT) return route.continue();
        unanswered.push(route.request().method() + ' ' + url.origin + url.pathname);
        return route.abort('failed');
      });
      await page.route(
        url => url.origin !== 'http://127.0.0.1:' + PORT,
        route => {
          const req = route.request();
          const url = new URL(req.url());
          if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
          const hit = fixture(url, req.method());
          if (!hit) {
            unanswered.push(req.method() + ' ' + url.origin + url.pathname);
            return route.abort('failed');
          }
          if (hit.abort) return route.abort('failed');
          return route.fulfill({
            status: hit.status,
            body: hit.body,
            headers: { ...cors, 'content-type': hit.type || 'application/json' },
          });
        },
      );
      await page.goto('http://127.0.0.1:' + PORT + '/');
      await t.until(() => !document.getElementById('splash'));
    },
  };

  try {
    await scenarios[scenarioName](t);
  } catch (e) {
    failures++;
    console.log('FAIL scenario threw: ' + e.message);
  }
  if (unanswered.length) {
    failures++;
    console.log('FAIL requests no fixture answered (aborted): ' + [...new Set(unanswered)].join(', '));
  }
  await browser.close();
  server.close();
  console.log(failures ? failures + ' failed. Screenshots: ' + shotDir : 'All passed. Screenshots: ' + shotDir);
  process.exit(failures ? 1 : 0);
}

// --- scenarios ---

const focusedKey = t => t.page.evaluate(() => (document.querySelector('.pin-key.focus') || {}).textContent || null);
const filledDots = t => t.page.evaluate(() => document.querySelectorAll('.pin-dot.filled').length);

const focusedName = t => t.page.evaluate(() => (document.querySelector('.user.focus .user-name') || {}).textContent || null);

const scenarios = {
  // The user screen at launch.
  async users(t) {
    await t.open();
    const shown = await t.until(() => document.querySelectorAll('.users:not(.hidden) .user').length === 4);
    t.expect('the user screen shows four users', shown);
    t.expect('the title is "Who is watching?"', (await t.text('.users-title')) === 'Who is watching?');
    t.expect('the first user (Chris) has focus', (await focusedName(t)) === 'Chris');
    await t.shot('chris-focused');

    await t.press('ArrowRight');
    t.expect(
      'right moves focus to Sam',
      await t.until(() => (document.querySelector('.user.focus .user-name') || {}).textContent === 'Sam'),
    );
    await t.shot('sam-focused');
    await t.press('ArrowLeft');
    t.expect(
      'left moves focus back to Chris',
      await t.until(() => (document.querySelector('.user.focus .user-name') || {}).textContent === 'Chris'),
    );

    await t.press('Escape');
    await t.page.waitForTimeout(300);
    t.expect('Back does nothing at launch', !t.page.isClosed() && (await t.page.$('.users:not(.hidden)')) !== null);

    await t.press('ArrowRight');
    await t.until(() => (document.querySelector('.user.focus .user-name') || {}).textContent === 'Sam');
    await t.press('Enter');
    const home = await t.until(() => document.querySelector('.home:not(.hidden) .nav-item') !== null);
    t.expect('Enter on an unprotected user (Sam) opens Home', home);
    const labels = await t.page.evaluate(() => [...document.querySelectorAll('.home:not(.hidden) .nav-item')].map(n => n.textContent));
    t.expect('the Home top bar has no Home item', !labels.includes('Home'));
    await t.shot('home');

    // plex.tv down: a fresh page where the user list cannot load.
    await t.page.context().close();
    await t.open({ homeUsers: { abort: true } });
    const retry = await t.until(
      () => (document.querySelector('.users-status') || {}).textContent === "Can't reach plex.tv. Press OK to retry.",
    );
    t.expect('plex.tv unreachable shows "Can\'t reach plex.tv. Press OK to retry."', retry);
    await t.shot('plex-unreachable');
  },

  // Sort field and direction in a library.
  async library(t) {
    await t.open();
    await t.until(() => document.querySelectorAll('.users:not(.hidden) .user').length === 4);
    await t.press('ArrowRight'); // Sam is not protected
    await t.until(() => (document.querySelector('.user.focus .user-name') || {}).textContent === 'Sam');
    await t.press('Enter');
    await t.until(() => document.querySelector('.home:not(.hidden) .nav-item') !== null);
    await t.until(() => window.__ss.session.server);
    const seen = t.watchServer();
    await t.page.evaluate(() => window.__ss.nav.openLibrary({ key: '1', title: 'Movies', type: 'movie' }));
    const items = () => seen.filter(u => u.startsWith('/library/sections/1/all?'));
    const lastSort = () => new URL('http://x' + items()[items().length - 1]).searchParams.get('sort');
    const header = want => t.until(w => (document.querySelector('.library:not(.hidden) .lib-sort') || {}).textContent === w, want);
    const settle = () => t.page.waitForTimeout(200);

    t.expect('the header shows "A–Z ▲"', await header('A–Z ▲'));
    t.expect('the first items request sorts by titleSort', lastSort() === 'titleSort');
    t.expect(
      'the hint names Sort, Direction and Jump',
      /Sort[\s\S]*Direction[\s\S]*CH ▲▼ Jump/.test((await t.text('.library:not(.hidden) .lib-hint')) || ''),
    );
    await t.shot('az-ascending');

    await t.press('2'); // desktop green
    t.expect('green flips the header to "A–Z ▼"', await header('A–Z ▼'));
    await settle();
    t.expect('the next items request carries titleSort:desc', lastSort() === 'titleSort:desc');
    await t.shot('az-descending');

    await t.press('3'); // desktop yellow
    t.expect('yellow cycles to "Recently added ▼"', await header('Recently added ▼'));
    await settle();
    t.expect('the next items request carries addedAt:desc', lastSort() === 'addedAt:desc');

    await t.press('2');
    t.expect('green flips to "Recently added ▲"', await header('Recently added ▲'));
    await settle();
    t.expect('ascending sends the bare addedAt', lastSort() === 'addedAt');
    await t.press('3');
    t.expect('yellow resets the direction to "Release date ▼"', await header('Release date ▼'));
    await settle();
    t.expect('the next items request carries originallyAvailableAt:desc', lastSort() === 'originallyAvailableAt:desc');
    await t.shot('release-date');

    // The filter panel and the empty state.
    const lastParam = name => new URL('http://x' + items()[items().length - 1]).searchParams.get(name);
    const active = want => t.until(w => (document.querySelector('.library:not(.hidden) .lib-active') || {}).textContent === w, want);
    const emptyShown = () => t.until(() => !document.querySelector('.library:not(.hidden) .lib-empty').classList.contains('hidden'));
    const sent = items().length;
    await t.press('4'); // desktop blue
    t.expect(
      'blue opens the filter panel',
      await t.until(() => document.querySelector('.library:not(.hidden) .lib-panel').classList.contains('open')),
    );
    await t.page.waitForTimeout(400);
    t.expect(
      'every panel row is on top of the grid',
      await t.page.evaluate(() => {
        // The panel has pointer-events: none; elementFromPoint skips it unless that is lifted.
        const panel = document.querySelector('.library:not(.hidden) .lib-panel');
        panel.style.pointerEvents = 'auto';
        const ok = [...panel.querySelectorAll('.lib-row')].every(r => {
          const b = r.getBoundingClientRect();
          const top = document.elementFromPoint(b.left + 20, b.top + b.height / 2);
          return !!top && !!top.closest('.lib-panel');
        });
        panel.style.pointerEvents = '';
        return ok;
      }),
    );
    await t.shot('panel-open');
    await t.press('Enter');
    await settle();
    t.expect('toggling sends no request while the panel is open', items().length === sent);
    await t.shot('panel-unwatched-on');
    // The value rows. The first genre list request fails.
    const rowText = i => t.page.evaluate(n => document.querySelectorAll('.library:not(.hidden) .lib-row')[n].textContent, i);
    const key = async name => {
      await t.press(name);
      await t.page.waitForTimeout(60);
    };
    t.expect(
      'the panel rows list Unwatched only, Genre, Content rating, Collection and Clear filters',
      (
        await t.page.evaluate(() => [...document.querySelectorAll('.library:not(.hidden) .lib-row')].map(r => r.textContent.split(':')[0]))
      ).join('|') === 'Unwatched only|Genre|Content rating|Collection|Clear filters',
    );
    t.expect(
      'the lists were asked for once each when the panel opened',
      ['genre', 'contentRating', 'collection'].every(f => seen.filter(u => u.startsWith('/library/sections/1/' + f)).length === 1),
    );
    await t.until(() => /Content rating: Any/.test(document.querySelectorAll('.library:not(.hidden) .lib-row')[2].textContent));
    t.expect('the filled rows read "Any"', (await rowText(2)) === 'Content rating: Any' && (await rowText(3)) === 'Collection: Any');
    t.expect('the failed genre list shows a message on its row', /^Genre: Could not load/.test(await rowText(1)));
    await t.shot('panel-list-failed');
    await key('ArrowDown');
    await key('Enter'); // retry
    t.expect(
      'Enter retries the genre list',
      await t.until(() => /Genre: Any/.test(document.querySelectorAll('.library:not(.hidden) .lib-row')[1].textContent)),
    );
    await t.shot('panel-lists-filled');
    await key('ArrowUp');
    await t.press('Escape');
    t.expect(
      'Back closes the panel',
      await t.until(() => !document.querySelector('.library:not(.hidden) .lib-panel').classList.contains('open')),
    );
    await settle();
    t.expect('one items request follows, with unwatched=1', items().length === sent + 1 && lastParam('unwatched') === '1');
    t.expect('the header lists "Unwatched only"', await active('Unwatched only'));
    t.expect('the empty state shows "Nothing matches"', await emptyShown());
    t.expect(
      'the empty state lists the filter',
      /Nothing matches[\s\S]*Unwatched only[\s\S]*Clear filters/.test((await t.text('.library:not(.hidden) .lib-empty')) || ''),
    );
    await t.shot('empty-state');
    await t.press('Enter'); // Clear filters
    await settle();
    t.expect('Enter on Clear filters sends one request without unwatched', items().length === sent + 2 && lastParam('unwatched') === null);
    t.expect('the header drops the filter', await active(''));
    t.expect(
      'the empty state is gone',
      await t.until(() => document.querySelector('.library:not(.hidden) .lib-empty').classList.contains('hidden')),
    );
    await t.shot('recovered');

    // Genre, rating and collection close into one items request.
    const sent2 = items().length;
    await t.press('4');
    await t.until(() => /Collection: Any/.test(document.querySelectorAll('.library:not(.hidden) .lib-row')[3].textContent));
    for (let i = 1; i <= 3; i++) {
      await key('ArrowDown');
      await key('ArrowRight');
    }
    t.expect(
      'the rows show the chosen values',
      (await rowText(1)) === 'Genre: Comedy' &&
        (await rowText(2)) === 'Content rating: G' &&
        (await rowText(3)) === 'Collection: Test Collection A',
    );
    await t.shot('panel-chosen');
    await settle();
    t.expect('no request while the panel is open', items().length === sent2);
    await t.press('Escape');
    await settle();
    t.expect(
      'Back sends one items request with genre, contentRating and collection',
      items().length === sent2 + 1 && lastParam('genre') === '11' && lastParam('contentRating') === 'G' && lastParam('collection') === '31',
    );
    t.expect('the header lists the three filters', await active('Comedy · G · Test Collection A'));
    await t.shot('three-filters');

    await t.press('4');
    await t.until(() => /Collection: Test Collection A/.test(document.querySelectorAll('.library:not(.hidden) .lib-row')[3].textContent));
    await key('ArrowDown');
    await key('ArrowDown'); // Content rating
    await key('ArrowLeft'); // G -> Any
    t.expect('Left on the rating returns it to "Any"', (await rowText(2)) === 'Content rating: Any');
    await t.shot('panel-rating-any');
    await t.press('Escape');
    await settle();
    t.expect(
      '"Any" removes the rating and keeps genre and collection',
      items().length === sent2 + 2 &&
        lastParam('contentRating') === null &&
        lastParam('genre') === '11' &&
        lastParam('collection') === '31',
    );
    t.expect('the header lists the two filters left', await active('Comedy · Test Collection A'));
    await t.shot('rating-removed');

    // Leaving and re-opening the library applies the saved state on the first request.
    await t.press('Escape'); // Back leaves the library
    await t.until(() => document.querySelector('.library:not(.hidden)') === null);
    const before = items().length;
    await t.page.evaluate(() => window.__ss.nav.openLibrary({ key: '1', title: 'Movies', type: 'movie' }));
    t.expect('the re-opened header shows "Release date ▼"', await header('Release date ▼'));
    t.expect('the re-opened header lists the two filters', await active('Comedy · Test Collection A'));
    const first = new URL('http://x' + items()[before]);
    t.expect(
      'the first items request of the re-opened library carries the saved sort and filters',
      items().length > before &&
        first.searchParams.get('sort') === 'originallyAvailableAt:desc' &&
        first.searchParams.get('genre') === '11' &&
        first.searchParams.get('collection') === '31',
    );
    await t.shot('reopened');
  },

  // Music tab: the Music library in the top bar, the Albums and Artists grids, and Back to Home.
  async music(t) {
    await t.open({ music: true });
    const seen = t.watchServer();
    const key = async name => {
      await t.press(name);
      await t.page.waitForTimeout(60);
    };
    await t.until(() => document.querySelectorAll('.users:not(.hidden) .user').length === 4);
    await key('ArrowRight'); // Sam has no PIN
    await key('Enter');
    t.expect(
      'Music is the first item in the top bar',
      await t.until(() => (document.querySelector('.home:not(.hidden) .nav-item') || {}).textContent === 'Music'),
    );
    t.expect('the main Home shows no music row', (await t.page.$$('.home .row')).length === 0);
    await t.shot('home');

    await key('ArrowUp'); // no rows: the top bar takes focus, on Music
    await key('Enter');
    t.expect('Enter on Music opens the Music tab', await t.until(() => document.querySelector('.music:not(.hidden)') !== null));
    const tabs = await t.page.$$eval('.music-tab', els => els.map(e => e.textContent));
    t.expect('the tabs are Discover, Albums, Artists and Playlists', tabs.join(',') === 'Discover,Albums,Artists,Playlists');
    t.expect('Discover is the open tab', await t.until(() => document.querySelector('.music .music-tab.on').textContent === 'Discover'));
    t.expect(
      'Discover opens with the Stations row, then the hubs in server order, with no mix or empty hub',
      await t.until(
        () =>
          [...document.querySelectorAll('.music .music-rows .row-title')].map(e => e.textContent).join(',') ===
          'Stations,Recently Added,Recently Played,Popular',
      ),
    );
    t.expect(
      'the hub request is for the Music section, with stations',
      seen.some(u => /^\/hubs\/sections\/5\?/.test(u) && /includeStations=1/.test(u)),
    );
    t.expect(
      'the station tiles show a drawn symbol and no cover',
      await t.until(() => {
        const tile = document.querySelector('.music .music-rows .tile');
        return tile && tile.querySelector('.tile-art svg') && getComputedStyle(tile.querySelector('.tile-art')).display !== 'none';
      }),
    );
    await t.shot('discover');
    await key('Enter'); // the first station
    t.expect(
      'a station plays: its queue comes from the station key, and now-playing hides Shuffle and Repeat',
      (await t.until(() => document.querySelector('.nowplaying:not(.hidden)') !== null)) &&
        seen.some(u => /^\/playQueues\?/.test(u) && /stations%2F1/.test(u)) &&
        (await t.until(() => document.querySelector('.nowplaying .np-button[aria-label="Shuffle"]').classList.contains('hidden'))),
    );
    await t.shot('station-playing');
    await key('Enter'); // Pause, so the station does not play through the checks below
    await key('Escape');
    t.expect('Back from the station returns to Discover', await t.until(() => document.querySelector('.music:not(.hidden)') !== null));

    await key('ArrowUp'); // first row: the tab bar
    await key('ArrowRight');
    t.expect(
      'the Albums grid shows its count',
      await t.until(() => document.querySelector('.music .lib-count').textContent === '3 albums'),
    );
    t.expect('an album tile reads "Artist · year"', (await t.text('.music .tile-sub')) === 'Test Artist One · 1997');
    const albumRequest = u => /\/library\/sections\/5\/all\?/.test(u) && /type=9/.test(u) && /sort=titleSort/.test(u);
    t.expect('the album request is type 9 sorted by title', seen.some(albumRequest));
    t.expect(
      'covers are requested at 240 by 240',
      seen.some(u => u.startsWith('/photo/:/transcode') && /width=240&height=240/.test(u)),
    );
    const frame = await t.page.$eval('.music .tile-frame', e => e.style.width + ' ' + e.style.height);
    t.expect('the tiles are 240 px square', frame === '240px 240px');
    await t.shot('albums');

    // Ticket 21: the Albums tab sorts and filters like a library.
    await t.press('3'); // desktop yellow
    t.expect(
      'yellow sorts Albums by Artist: the header and the request say so',
      (await t.until(() => document.querySelector('.music .lib-sort').textContent === 'Artist ▲')) &&
        seen.some(u => /\/library\/sections\/5\/all\?/.test(u) && /type=9/.test(u) && /sort=artist\.titleSort/.test(u)),
    );
    await t.press('4'); // desktop blue
    t.expect(
      'blue opens the filter panel; the genre list request is for albums (type 9)',
      (await t.until(() => document.querySelector('.music .lib-panel.open') !== null)) &&
        (await t.until(() => (document.querySelector('.music .lib-panel.open .lib-row') || {}).textContent === 'Genre: Any')) &&
        seen.some(u => /\/library\/sections\/5\/genre\?/.test(u) && /type=9/.test(u)),
    );
    await key('ArrowRight'); // the first genre
    await key('Escape'); // close: one reload with the genre
    t.expect(
      'a genre filter on Albums: the count changes',
      (await t.until(() => document.querySelector('.music .lib-count').textContent === '1 album')) &&
        seen.some(u => /\/library\/sections\/5\/all\?/.test(u) && /genre=48999/.test(u)),
    );
    await t.shot('albums-filtered');
    const genreLists = () => seen.filter(u => /\/library\/sections\/5\/genre\?/.test(u)).length;
    const listsBefore = genreLists();
    await t.press('4');
    // The row reads "Genre: A Cappella" before and after its list lands; Left works only on a loaded list.
    for (let i = 0; i < 60 && genreLists() <= listsBefore; i++) await t.page.waitForTimeout(50);
    // The Decade row reads "Decade: Any" once its list landed; the lists are asked for together, Genre first.
    await t.until(() => [...document.querySelectorAll('.music .lib-panel.open .lib-row')].some(r => r.textContent === 'Decade: Any'));
    await t.page.waitForTimeout(50);
    await key('ArrowLeft'); // Any
    await key('Escape');
    t.expect(
      'Any takes the genre off: the count is back',
      await t.until(() => document.querySelector('.music .lib-count').textContent === '3 albums'),
    );

    // The album page plays the album, and the next track follows.
    await key('ArrowDown'); // the grid, on the first album
    await key('Enter');
    t.expect('Enter on an album opens its page', await t.until(() => document.querySelector('.album:not(.hidden)') !== null));
    t.expect('the album page shows the album title', (await t.text('.album .album-title')) === 'Test Album One');
    t.expect(
      'the album page lists its tracks',
      await t.until(() => document.querySelectorAll('.album .track-row:not([style*="hidden"])').length === 2),
    );
    t.expect(
      'the album cover is requested at 600 by 600',
      seen.some(u => u.startsWith('/photo/:/transcode') && /width=600&height=600/.test(u)),
    );
    await t.shot('album');
    await key('Enter'); // track 1: focus opens on it

    // Playing a track opens now-playing. The tracks last 2 s, so the checks pause first.
    const np = sel => t.text('.nowplaying ' + sel);
    const title = want => t.until(w => (document.querySelector('.nowplaying .np-title') || {}).textContent === w, want);
    t.expect('Play opens now-playing', await t.until(() => document.querySelector('.nowplaying:not(.hidden)') !== null));
    t.expect('now-playing shows the first track', await title('Test Track 1'));
    await key('Enter'); // Pause, focused first
    t.expect(
      'Enter on Pause pauses: the button reads Play',
      await t.until(() => document.querySelector('.nowplaying .np-button[aria-label="Play"]') !== null),
    );
    // The media keys work from now-playing; the router offers them to every screen first.
    await key(' '); // Play/Pause key resumes
    t.expect(
      'the Play/Pause key resumes: the button reads Pause',
      await t.until(() => document.querySelector('.nowplaying .np-button[aria-label="Pause"]') !== null),
    );
    await key(' ');
    t.expect(
      'the Play/Pause key pauses: the button reads Play',
      await t.until(() => document.querySelector('.nowplaying .np-button[aria-label="Play"]') !== null),
    );
    await key('n'); // next track key
    t.expect('the next-track key plays the second track', await title('Test Track 2'));
    await key('b'); // previous track key, a moment into the track
    t.expect('the previous-track key plays the first track again', await title('Test Track 1'));
    await key(' ');
    t.expect(
      'the Play/Pause key pauses again',
      await t.until(() => document.querySelector('.nowplaying .np-button[aria-label="Play"]') !== null),
    );
    t.expect('"Playing from" names the album', (await np('.np-from')) === 'Playing from Test Album One');
    t.expect('the seek bar shows the track length', (await np('.np-total')) === '0:02');
    t.expect(
      'Up next lists the second track',
      (await t.page.$$eval('.nowplaying .np-row-title', els => els.map(e => e.textContent).filter(Boolean))).join() === 'Test Track 2',
    );
    t.expect('the now-playing cover is 600 by 600', /width=600&height=600/.test(await t.page.$eval('.nowplaying .np-cover', e => e.src)));
    t.expect(
      'Previous, Play/Pause, Next, Shuffle and Repeat show an icon and no text',
      (
        await t.page.$$eval('.nowplaying .np-button', els =>
          els.slice(0, 5).map(e => (e.querySelector('svg') ? 'icon' : 'none') + ':' + e.textContent),
        )
      ).join() === 'icon:,icon:,icon:,icon:,icon:',
    );
    await t.shot('now-playing');
    t.expect(
      'Play created a play queue for the album',
      seen.some(u => /^\/playQueues\?.*library%2Fmetadata%2F2001/.test(u)),
    );

    await key('ArrowRight');
    await key('Enter'); // Next
    t.expect('Next plays the second track', await title('Test Track 2'));
    t.expect(
      'the second track file was requested',
      seen.some(u => u.startsWith('/library/parts/2/track.wav')),
    );
    await key('ArrowLeft');
    await key('ArrowLeft');
    await key('Enter'); // Previous, a moment into the track: the track before it
    t.expect('Previous plays the first track again', await title('Test Track 1'));
    await key('ArrowRight');
    await key('Enter'); // Pause
    await key('ArrowRight');
    await key('ArrowRight');
    await key('Enter'); // Shuffle
    t.expect(
      'Shuffle shuffles the queue on the server and the button is pressed',
      (await t.until(() => document.querySelector('.nowplaying .np-button[aria-label="Shuffle"][aria-pressed="true"]') !== null)) &&
        seen.some(u => u.startsWith('/playQueues/9/shuffle')),
    );
    await key('Enter'); // Shuffle off
    t.expect(
      'Shuffle again unshuffles the queue',
      (await t.until(() => document.querySelector('.nowplaying .np-button[aria-label="Shuffle"][aria-pressed="false"]') !== null)) &&
        seen.some(u => u.startsWith('/playQueues/9/unshuffle')),
    );
    await key('ArrowRight');
    const repeatLabels = [];
    for (let i = 0; i < 3; i++) {
      await key('Enter'); // Repeat
      repeatLabels.push(await t.page.$eval('.nowplaying .np-button.focus', e => e.getAttribute('aria-label')));
    }
    t.expect('Repeat cycles Repeat all, Repeat one, Repeat', repeatLabels.join() === 'Repeat all,Repeat one,Repeat');
    await key('ArrowRight');
    await key('Enter'); // Star: rating starts at 1 star
    await key('ArrowRight');
    await key('Enter'); // save 2 stars
    t.expect(
      'Star sets a rating: 2 stars send rating 4',
      (await t.until(() => (document.querySelector('.nowplaying .np-button.focus') || {}).textContent === '★★☆☆☆')) &&
        seen.some(u => u.startsWith('/:/rate?') && /[?&]rating=4(&|$)/.test(u)),
    );
    await t.shot('now-playing-buttons');
    for (let i = 0; i < 4; i++) await key('ArrowLeft');
    await key('ArrowDown'); // Up next
    t.expect(
      'Down from the buttons focuses the first Up next row',
      await t.until(() => (document.querySelector('.nowplaying .np-row.focus .np-row-title') || {}).textContent === 'Test Track 2'),
    );
    await key('Enter');
    t.expect('Enter on an Up next row jumps to it', await title('Test Track 2'));
    t.expect(
      'after the last track the screen closes and the album page shows',
      await t.until(() => document.querySelector('.album:not(.hidden)') !== null && document.querySelector('.nowplaying') === null),
    );
    await key('Escape');
    t.expect(
      'Back from the album page returns to the Albums grid',
      await t.until(() => document.querySelector('.music:not(.hidden)') !== null),
    );

    await key('ArrowUp'); // first row: the tab bar
    await key('ArrowRight');
    t.expect(
      'the Artists grid shows its count',
      await t.until(() => document.querySelector('.music .lib-count').textContent === '2 artists'),
    );
    const artistRequest = u => /\/library\/sections\/5\/all\?/.test(u) && /type=8/.test(u) && /sort=titleSort/.test(u);
    t.expect('the artist request is type 8 sorted by title', seen.some(artistRequest));
    t.expect('an artist tile shows the name', (await t.text('.music .tile-cap')) === 'Test Artist One');
    t.expect('Artists keeps its own view: A–Z ascending', (await t.text('.music .lib-sort')) === 'A–Z ▲');
    await t.shot('artists');

    // The artist page has Popular and Albums tabs, and plays every track.
    await key('ArrowDown'); // the grid, on the first artist
    await key('Enter');
    t.expect('Enter on an artist opens its page', await t.until(() => document.querySelector('.artist:not(.hidden)') !== null));
    t.expect('the artist page shows the name', (await t.text('.artist .artist-name')) === 'Test Artist One');
    t.expect(
      'the tabs are Popular and Albums',
      await t.until(() => [...document.querySelectorAll('.artist .artist-tab')].map(e => e.textContent).join() === 'Popular,Albums'),
    );
    t.expect(
      'the album tiles read "Artist · year"',
      await t.until(
        () =>
          [...new Set([...document.querySelectorAll('.artist .tile-sub')].map(e => e.textContent).filter(Boolean))].sort().join() ===
          'Test Artist One · 1997,Test Artist One · 2003',
      ),
    );
    await t.shot('artist');
    const trackRequests = () => seen.filter(u => u.startsWith('/library/parts/1/track.wav')).length;
    const before = trackRequests();
    await key('Enter'); // Play all
    t.expect(
      'Play all created a play queue for the artist',
      seen.some(u => /^\/playQueues\?.*library%2Fmetadata%2F1001/.test(u)),
    );
    await t.page.waitForTimeout(500);
    t.expect('Play all starts a track', trackRequests() > before);
    t.expect('Play all opens now-playing', await t.until(() => document.querySelector('.nowplaying:not(.hidden)') !== null));
    await key('Escape'); // music plays on under the artist page
    t.expect('Back from now-playing shows the artist page', await t.until(() => document.querySelector('.artist:not(.hidden)') !== null));
    await key('ArrowDown'); // the tab bar
    await key('ArrowRight'); // the Albums tab
    await key('ArrowDown'); // the album grid
    await key('Enter');
    t.expect(
      'Enter on an album opens its page',
      await t.until(() => (document.querySelector('.album:not(.hidden) .album-title') || {}).textContent === 'Test Album One'),
    );
    await key('Escape');
    await key('Escape');
    t.expect(
      'Back from the artist page returns to the Artists grid',
      await t.until(() => document.querySelector('.music:not(.hidden)') !== null),
    );

    // The Playlists tab lists audio playlists; Play starts a track.
    await key('ArrowUp'); // first row: the tab bar
    await key('ArrowRight');
    t.expect(
      'the Playlists grid shows its count',
      await t.until(() => document.querySelector('.music .lib-count').textContent === '1 playlist'),
    );
    t.expect(
      'the playlist request is for audio playlists',
      seen.some(u => /^\/playlists\?.*playlistType=audio/.test(u)),
    );
    t.expect('a playlist tile shows the name', (await t.text('.music .tile-cap')) === 'Test Playlist');
    t.expect('a playlist tile reads its track count', (await t.text('.music .tile-sub')) === '2 tracks');
    await t.shot('playlists');
    await key('ArrowDown'); // the grid, on the first playlist
    await key('Enter');
    t.expect('Enter on a playlist opens its page', await t.until(() => document.querySelector('.album:not(.hidden)') !== null));
    t.expect('the playlist page shows the playlist title', (await t.text('.album:not(.hidden) .album-title')) === 'Test Playlist');
    t.expect(
      'the playlist page lists its tracks',
      await t.until(() => document.querySelectorAll('.album:not(.hidden) .track-row:not([style*="hidden"])').length === 2),
    );
    await t.shot('playlist');
    await key('Enter'); // Play
    t.expect(
      'Play on the playlist page opens now-playing on the first track',
      await t.until(() => (document.querySelector('.nowplaying:not(.hidden) .np-title') || {}).textContent === 'Test Track 1'),
    );
    t.expect(
      'Play created a play queue for the playlist',
      seen.some(u => /^\/playQueues\?.*playlistID=9001/.test(u)),
    );
    await t.shot('playlist-playing');
    await key('Enter'); // Pause: the 2 s tracks would end before the chip checks
    const chipReads = want =>
      t.until(w => (e => e && !e.classList.contains('hidden') && e.textContent === w)(document.querySelector('.chip')), want);
    await key('Escape'); // now-playing
    t.expect('Back with the chip: the playlist page shows the chip, paused', await chipReads('❚❚ Test Track 1 · Test Artist One'));
    await key('Escape');
    t.expect(
      'Back from the playlist page returns to the Playlists grid',
      await t.until(() => document.querySelector('.music:not(.hidden)') !== null),
    );

    await key('Escape');
    t.expect(
      'Back returns to the main Home',
      await t.until(() => document.querySelector('.home:not(.hidden)') !== null && document.querySelector('.music') === null),
    );
    t.expect('the chip shows on the main Home', await chipReads('❚❚ Test Track 1 · Test Artist One'));
    await t.shot('home-again');
    await key('ArrowUp'); // the top bar
    await key('ArrowUp'); // the chip
    t.expect('Up from the top bar focuses the chip', await t.until(() => document.querySelector('.chip.focus') !== null));
    await t.shot('home-chip');
    await key('Enter');
    t.expect(
      'Enter on the chip opens now-playing',
      await t.until(() => document.querySelector('.nowplaying:not(.hidden)') !== null && document.querySelector('.chip.hidden') !== null),
    );
    await key('Escape');
    t.expect('Back from now-playing returns to the main Home', await t.until(() => document.querySelector('.home:not(.hidden)') !== null));

    await key('ArrowRight'); // the top bar: Search
    await key('Enter');
    t.expect('Search opens', await t.until(() => document.querySelector('.search:not(.hidden)') !== null));
    await t.page.waitForTimeout(100); // the input takes focus 50 ms after the screen shows
    await t.page.keyboard.type('test');
    await key('Enter');
    t.expect(
      'a search returns an album row with square tiles; the mood hub is dropped',
      await t.until(
        () =>
          [...document.querySelectorAll('.search .row-title')].map(e => e.textContent).join(',') === 'Albums' &&
          document.querySelector('.search .tile-square') !== null,
      ),
    );
    await t.shot('search-music');
    await key('ArrowDown'); // the results arrived after Enter: Down moves from the input to them
    await key('Enter');
    t.expect(
      'Enter on the album result opens the album page',
      await t.until(() => (document.querySelector('.album:not(.hidden) .album-title') || {}).textContent === 'Test Album One'),
    );
  },

  // The PIN pad.
  async pin(t) {
    await t.open();
    // Arrow presses in one animation frame collapse, so pause after each key.
    const key = async name => {
      await t.press(name);
      await t.page.waitForTimeout(60);
    };
    const switches = [];
    t.page.on('request', r => r.method() === 'POST' && /\/switch/.test(r.url()) && switches.push(r.url()));
    await t.until(() => document.querySelectorAll('.users:not(.hidden) .user').length === 4);
    await t.press('Enter'); // Chris is protected
    t.expect('Enter on a protected user opens the pad', await t.until(() => document.querySelector('.pin.open') !== null));
    t.expect('the pad shows Chris', (await t.text('.pin.open .pin-name')) === 'Chris');
    t.expect('focus starts on 1', (await focusedKey(t)) === '1');
    await t.shot('pad');

    for (let i = 0; i < 3; i++) await key('ArrowDown');
    await key('ArrowDown');
    t.expect(
      'down from 7 stays on 7 (no stop on the empty cell)',
      await t.until(() => document.querySelector('.pin-key.focus').textContent === '7'),
    );
    await key('ArrowRight');
    await key('ArrowDown');
    t.expect('down from 8 reaches 0', await t.until(() => document.querySelector('.pin-key.focus').textContent === '0'));
    await key('ArrowLeft');
    await t.page.waitForTimeout(100);
    t.expect('left from 0 skips the empty cell and stays on 0', (await focusedKey(t)) === '0');

    await key('ArrowUp');
    await key('ArrowUp');
    t.expect('up twice from 0 reaches 5', await t.until(() => document.querySelector('.pin-key.focus').textContent === '5'));
    await key('Enter');
    await key('Enter');
    t.expect('two digits fill two dots', await t.until(() => document.querySelectorAll('.pin-dot.filled').length === 2));
    t.expect('no digit shows in the dots', (await t.page.evaluate(() => document.querySelector('.pin-dots').textContent)) === '');
    await t.shot('entering');

    await key('Enter');
    await key('Enter'); // 5555: the fourth digit submits
    t.expect(
      'the fourth digit shows "Wrong PIN. Try again." for a wrong PIN',
      await t.until(() => (document.querySelector('.pin-msg') || {}).textContent === 'Wrong PIN. Try again.'),
    );
    t.expect('the wrong PIN cleared the dots', (await filledDots(t)) === 0);
    t.expect('the PIN was submitted once', switches.length === 1);
    t.expect('the request carried the PIN', switches[0] && new URL(switches[0]).searchParams.get('pin') === '5555');
    await t.shot('wrong');

    // Keyboard digits enter digits after a wrong PIN; 1 to 3 are colour keys elsewhere.
    for (const digit of ['1', '2', '3']) await key(digit);
    t.expect('keyboard 1, 2, 3 fill three dots', await t.until(() => document.querySelectorAll('.pin-dot.filled').length === 3));
    t.expect('the pad kept its focus on 5', (await focusedKey(t)) === '5');
    t.expect('three digits submit nothing yet', switches.length === 1);

    await t.press('Escape');
    t.expect(
      'Back returns to the user list',
      await t.until(
        () => document.querySelector('.pin.open') === null && document.querySelector('.users:not(.hidden) .user.focus') !== null,
      ),
    );
    t.expect('Chris keeps focus on the list', (await focusedName(t)) === 'Chris');
  },
  // Settings shows the active user and switches it.
  async settings(t) {
    await t.open();
    const key = async name => {
      await t.press(name);
      await t.page.waitForTimeout(60);
    };
    const onTile = name => t.until(n => (document.querySelector('.user.focus .user-name') || {}).textContent === n, name);
    await t.until(() => document.querySelectorAll('.users:not(.hidden) .user').length === 4);
    await key('ArrowRight');
    await key('ArrowRight');
    await onTile('Mia');
    await key('Enter');
    await t.until(() => document.querySelector('.home:not(.hidden) .nav-item') !== null);
    await t.page.evaluate(() => window.__ss.nav.openSettings());
    t.expect('Settings opens', await t.until(() => document.querySelector('.settings:not(.hidden)') !== null));
    t.expect('the chip shows the name Mia', (await t.text('.who-chip .who-name')) === 'Mia');
    t.expect('the chip shows "Watching now · Restricted"', (await t.text('.who-chip .who-sub')) === 'Watching now · Restricted');
    t.expect('"Switch user" is the first row and has focus', (await t.text('.setting.focus .setting-label')) === 'Switch user');
    t.expect('the chip is not focusable', (await t.page.$('.who-chip.focus, .who-chip.setting')) === null);
    await t.shot('settings');

    await key('Enter');
    t.expect('Enter opens the user list', await t.until(() => document.querySelectorAll('.users:not(.hidden) .user').length === 4));
    await key('Escape');
    t.expect('Back on the list returns to Settings', await t.until(() => document.querySelector('.settings:not(.hidden)') !== null));
    t.expect('the user list is gone', (await t.page.$('.users')) === null);

    await key('Enter');
    await t.until(() => document.querySelectorAll('.users:not(.hidden) .user').length === 4);
    await key('Enter'); // Chris is protected
    t.expect('a protected user asks for the PIN', await t.until(() => document.querySelector('.pin.open') !== null));
    await t.shot('pin');
    await key('Escape');
    await key('ArrowRight'); // Sam
    await onTile('Sam');
    await key('Enter');
    t.expect('switching opens Home', await t.until(() => document.querySelector('.home:not(.hidden) .nav-item') !== null));
    const screens = await t.page.evaluate(() => [...document.querySelectorAll('#app > .screen')].map(e => e.className));
    t.expect('Home is the only screen left: Back cannot reach Settings or the user list', screens.length === 1 && /home/.test(screens[0]));
    await t.page.evaluate(() => window.__ss.nav.openSettings());
    await t.until(() => document.querySelector('.settings:not(.hidden)') !== null);
    t.expect('Settings now shows Sam without a tag', (await t.text('.who-chip .who-sub')) === 'Watching now');
    await t.shot('settings-sam');
  },
};

main();
