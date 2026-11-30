import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic } = await import('../app/js/music/session.js');
const { ArtistScreen } = await import('../app/js/screens/artist.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');
const { initInput, inject } = await import('../app/js/input.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const flush = () => new Promise(resolve => setImmediate(resolve));
const fixture = name => JSON.parse(readFileSync(new URL('./fixtures/music/artist-album/' + name, import.meta.url), 'utf8'));

const SP = { ratingKey: '30087', type: 'artist', title: 'Smashing Pumpkins', thumb: '/library/metadata/30087/thumb/1' };
const CW = { ratingKey: '26788', type: 'artist', title: 'Chelsea Wolfe', thumb: '/library/metadata/26788/thumb/1' };
const AG = { ratingKey: '21776', type: 'artist', title: 'AGONICA', thumb: '' };
const SLUG = { 30087: 'smashing-pumpkins', 26788: 'chelsea-wolfe', 21776: 'agonica' };
const detailOf = artist => fixture(SLUG[artist.ratingKey] + '-detail.json').MediaContainer.Metadata[0];

// Plex behind fetch: only the artist detail answers; every other call is a 404, so the albums part fails and the page still shows its detail parts.
function fakePlex() {
  globalThis.fetch = async url => {
    const u = new URL(String(url));
    const detail = u.pathname.match(/^\/library\/metadata\/(\d+)$/);
    if (!detail || !SLUG[detail[1]]) return { ok: false, status: 404, text: async () => '' };
    return { ok: true, text: async () => JSON.stringify(fixture(SLUG[detail[1]] + '-detail.json')) };
  };
}

const reset = () => {
  const root = { appendChild() {}, removeChild() {} };
  router.init(root, null);
  initInput({ document: globalThis.document, raf: cb => cb() });
  router.reset({ el: new FakeEl('div') });
};
afterEach(reset);
after(reset);

// The screen on top of a base screen, so Back has somewhere to go.
async function open(artist, deps) {
  fakePlex();
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  session.userId = 7;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: () => ({ open() {}, stop() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
  const screen = ArtistScreen(artist, deps);
  await flush();
  reset();
  const base = { el: new FakeEl('div') };
  router.reset(base);
  router.push(screen);
  return { screen, base };
}

const focused = screen =>
  screen.el
    .all('focus')
    .map(e => e.getAttribute('aria-label'))
    .join();
const tabLabels = screen => screen.el.all('artist-tab').map(t => t.textContent);

test('Smashing Pumpkins and Chelsea Wolfe show an About tab; AGONICA has no bio and no tags, so none', async () => {
  for (const [artist, expected] of [
    [SP, true],
    [CW, true],
    [AG, false],
  ]) {
    const { screen } = await open(artist);
    assert.equal(tabLabels(screen).includes('About'), expected, artist.title);
  }
});

// Moves focus to the About tab, then into its content.
function intoAbout(screen) {
  inject('down');
  for (let i = 0; i < 10 && focused(screen) !== 'About'; i++) inject('right');
  assert.equal(focused(screen), 'About');
  inject('down');
}
const panelOf = screen => screen.el.find('text-panel');

test('the bio shows in one box that ends with an ellipsis; OK opens the whole bio in the panel', async () => {
  const bio = detailOf(SP).summary;
  assert.equal(bio.length > 12000, true);
  const { screen } = await open(SP);
  intoAbout(screen);
  const box = screen.el
    .find('about-bio')
    .all('about-para')
    .map(p => p.textContent)
    .join('\n');
  assert.equal(box.endsWith('…'), true);
  assert.equal(box.length < 1000, true);
  assert.equal(bio.startsWith(box.slice(0, 100)), true);
  assert.equal(panelOf(screen).classList.contains('open'), false);
  inject('enter');
  assert.equal(panelOf(screen).classList.contains('open'), true);
  assert.deepEqual(
    paragraphs(bodyOf(screen)),
    bio.split('\n').map(l => l.trim()),
  );
});

const bodyOf = screen => screen.el.find('text-panel-body');

test('Up and Down scroll the panel by transform and stop at the top and at the end of the text', async () => {
  const { screen } = await open(SP, { measure: () => ({ content: 3000, view: 800 }) });
  intoAbout(screen);
  inject('enter');
  assert.equal(bodyOf(screen).style.transform, 'translateY(0px)');
  inject('up'); // already at the top
  assert.equal(bodyOf(screen).style.transform, 'translateY(0px)');
  inject('down');
  const first = Number(/translateY\((-\d+)px\)/.exec(bodyOf(screen).style.transform)[1]);
  assert.equal(first < 0, true);
  for (let i = 0; i < 20; i++) inject('down');
  assert.equal(bodyOf(screen).style.transform, 'translateY(-2200px)'); // 3000 high text in an 800 high view
  inject('up');
  const up = Number(/translateY\((-\d+)px\)/.exec(bodyOf(screen).style.transform)[1]);
  assert.equal(up > -2200, true);
  for (let i = 0; i < 20; i++) inject('up');
  assert.equal(bodyOf(screen).style.transform, 'translateY(0px)');
});

test('OK closes the panel and the screen stays', async () => {
  const { screen } = await open(SP);
  intoAbout(screen);
  inject('enter');
  inject('enter');
  assert.equal(panelOf(screen).classList.contains('open'), false);
  assert.equal(router.top(), screen);
  assert.equal(focused(screen), '');
  assert.equal(screen.el.find('about-bio').classList.contains('focus'), true);
});

test('Back closes the panel and does not leave the screen; the next Back leaves it', async () => {
  const { screen, base } = await open(SP);
  intoAbout(screen);
  inject('enter');
  inject('back');
  assert.equal(panelOf(screen).classList.contains('open'), false);
  assert.equal(router.top(), screen);
  inject('back');
  assert.equal(router.top(), base);
});

test('while the panel is open no other key reaches the screen', async () => {
  const { screen } = await open(SP);
  intoAbout(screen);
  inject('enter');
  for (const key of ['left', 'right', 'up', 'down']) inject(key);
  assert.equal(panelOf(screen).classList.contains('open'), true);
  assert.equal(screen.el.find('about-bio').classList.contains('focus'), true);
  inject('back');
  assert.equal(focused(screen), '');
  assert.equal(screen.el.find('about-bio').classList.contains('focus'), true);
  inject('up'); // Up from the bio goes back to the tab row
  assert.equal(focused(screen), 'About');
});

const chipsOf = screen => screen.el.all('about-chip');
const tags = list => list.map(t => t.tag);

test('the styles and moods show as chips: styles first, then moods', async () => {
  const detail = detailOf(SP);
  const { screen } = await open(SP);
  intoAbout(screen);
  assert.deepEqual(
    chipsOf(screen).map(c => c.textContent),
    tags(detail.Style).concat(tags(detail.Mood)),
  );
});

test('Down from the bio reaches the style chips, then the mood chips; Left and Right move along a row', async () => {
  const detail = detailOf(SP);
  const { screen } = await open(SP);
  intoAbout(screen);
  const chipFocus = () =>
    chipsOf(screen)
      .filter(c => c.classList.contains('focus'))
      .map(c => c.textContent);
  assert.deepEqual(chipFocus(), []);
  inject('down');
  assert.deepEqual(chipFocus(), [detail.Style[0].tag]);
  assert.equal(screen.el.find('about-bio').classList.contains('focus'), false);
  inject('right');
  assert.deepEqual(chipFocus(), [detail.Style[1].tag]);
  inject('left');
  inject('left'); // no wrap
  assert.deepEqual(chipFocus(), [detail.Style[0].tag]);
  inject('down');
  assert.deepEqual(chipFocus(), [detail.Mood[0].tag]);
  inject('up');
  inject('up');
  assert.equal(screen.el.find('about-bio').classList.contains('focus'), true);
});

const paragraphs = el => el.all('about-para').map(p => p.textContent);

test('the panel shows one paragraph per line of the bio, in order', async () => {
  const lines = detailOf(SP)
    .summary.split('\n')
    .map(l => l.trim());
  assert.equal(lines.length, 13);
  const { screen } = await open(SP);
  intoAbout(screen);
  inject('enter');
  assert.deepEqual(paragraphs(bodyOf(screen)), lines);
});
