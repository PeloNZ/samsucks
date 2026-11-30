import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { after, beforeEach, test } from 'node:test';
import { FakeEl, installFakeDom } from './fake-dom.mjs';

installFakeDom();

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic } = await import('../app/js/music/session.js');
const { AlbumScreen } = await import('../app/js/screens/album.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

const reset = () => {
  router.init(new FakeEl('div'));
  router.reset({ el: new FakeEl('div') });
};
beforeEach(reset);
after(reset);

const flush = () => new Promise(resolve => setImmediate(resolve));
const DIR = new URL('./fixtures/music/artist-album/', import.meta.url);
const fixture = name => JSON.parse(readFileSync(new URL(name, DIR), 'utf8'));
const detailOf = id => fixture('album-' + id + '-detail.json').MediaContainer.Metadata[0];

// Plex behind fetch, answering with the ticket 01 probe responses. `hold` keeps the detail answers of the albums it names until `release` runs.
// `edit` changes each album detail answer.
function fakePlex({ hold = [], edit = mc => mc } = {}) {
  const calls = [];
  const queries = [];
  const held = {};
  const reply = mc => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) });
  globalThis.fetch = async url => {
    const u = new URL(String(url));
    calls.push(u.pathname);
    if (u.pathname === '/library/sections') return reply(JSON.parse(readFileSync(new URL('../sections.json', DIR), 'utf8')).MediaContainer);
    if (u.pathname === '/library/sections/5/all') {
      queries.push(Object.fromEntries(u.searchParams));
      return reply({ size: 0, totalSize: 0, Metadata: [] });
    }
    if (u.pathname === '/library/metadata/30087/children') return reply(fixture('smashing-pumpkins-albums.json').MediaContainer);
    const m = u.pathname.match(/^\/library\/metadata\/(\d+)(\/children)?$/);
    const file = m && 'album-' + m[1] + (m[2] ? '-tracks' : '-detail') + '.json';
    if (file && existsSync(new URL(file, DIR))) {
      const answer = reply(m[2] ? fixture(file).MediaContainer : edit(fixture(file).MediaContainer));
      if (m[2] || !hold.includes(m[1])) return answer;
      return new Promise(resolve => {
        held[m[1]] = () => resolve(answer);
      });
    }
    return { ok: false, status: 404, text: async () => '' };
  };
  return { calls, queries, release: key => held[key]() };
}

async function open(id, options) {
  const plex = fakePlex(options);
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  session.userId = 7;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: () => ({ open() {}, stop() {}, pause() {}, resume() {}, restart() {}, seek() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
  const screen = AlbumScreen(detailOf(id), { timers: options && options.timers });
  router.push(screen);
  await flush();
  return { screen, ...plex };
}

// Timers the test moves by hand.
function fakeTimers() {
  const pending = new Map();
  let next = 1;
  return {
    now: () => 0,
    setTimeout: (fn, ms) => {
      pending.set(next, { fn, ms });
      return next++;
    },
    clearTimeout: id => pending.delete(id),
    fire: () => {
      for (const t of [...pending.values()]) t.fn();
    },
  };
}

const side = screen => screen.el.find('album-side');
const fact = (screen, label) => {
  const row = screen.el.all('about-fact').find(r => r.find('about-fact-label').textContent === label);
  return row && row.find('about-fact-value').textContent;
};

// 13 by Black Sabbath (25667): matched, with review, rating 9, label Vertigo and a date.
test('a matched album shows the review cut with an ellipsis, rating, label and date beside the tracks', async () => {
  const { screen } = await open('25667');
  const review = screen.el
    .find('about-bio')
    .all('about-para')
    .map(p => p.textContent)
    .join('\n');
  const full = detailOf('25667').summary;
  assert.ok(review.endsWith('…'));
  assert.ok(review.length < full.length);
  assert.ok(full.startsWith(review.slice(0, -1)));
  assert.equal(fact(screen, 'Critic rating'), '9');
  assert.equal(fact(screen, 'Label'), 'Vertigo');
  assert.equal(fact(screen, 'Released'), '2013-01-01');
  assert.equal(screen.el.find('album-about').parentNode, side(screen));
});

test('an unmatched album (local:// guid) shows no About this album box', async () => {
  const { screen } = await open('30246');
  assert.equal(side(screen).children.length, 0);
});

test('a matched album with one mood and the label "[no label]" shows them as given, with no review or rating', async () => {
  const { screen } = await open('30263');
  assert.ok(!screen.el.find('about-bio'));
  assert.ok(!fact(screen, 'Critic rating'));
  assert.equal(fact(screen, 'Label'), '[no label]');
  assert.equal(fact(screen, 'Released'), '1999-01-01');
  assert.deepEqual(
    screen.el.all('about-chip').map(c => c.textContent),
    ['Brooding'],
  );
});

const focused = screen =>
  screen.el
    .all('focus')
    .map(e => (e.find('track-title') ? 'track ' + e.find('track-title').textContent : e.textContent))
    .join('|');
const panelOf = screen => screen.el.find('text-panel');

test('Right from the track row focuses the review box; OK opens the full review and OK closes it', async () => {
  const { screen } = await open('25667');
  assert.match(focused(screen), /^track /);
  assert.equal(screen.onKey('right'), true);
  assert.ok(screen.el.find('about-bio').classList.contains('focus'));
  assert.equal(screen.el.all('track-row').filter(r => r.classList.contains('focus')).length, 0);
  screen.onKey('enter');
  assert.ok(panelOf(screen).classList.contains('open'));
  assert.deepEqual(
    screen.el
      .find('text-panel-body')
      .all('about-para')
      .map(p => p.textContent),
    detailOf('25667')
      .summary.split('\n')
      .map(l => l.trim()),
  );
  assert.equal(screen.onKey('enter'), true);
  assert.ok(!panelOf(screen).classList.contains('open'));
});

test('Back closes the review panel and the screen stays', async () => {
  const { screen } = await open('25667');
  screen.onKey('right');
  screen.onKey('enter');
  assert.equal(screen.onKey('back'), true);
  assert.ok(!panelOf(screen).classList.contains('open'));
  assert.ok(screen.el.find('about-bio').classList.contains('focus'));
  assert.equal(screen.onKey('back'), false);
});

test('Down and Up move between the review box and the chips; Left returns to the same track row', async () => {
  const { screen } = await open('25667');
  screen.onKey('down');
  screen.onKey('down');
  assert.equal(focused(screen), 'track Loner');
  screen.onKey('right');
  screen.onKey('down');
  assert.equal(focused(screen), 'Heavy Metal');
  screen.onKey('down');
  assert.equal(focused(screen), 'Bleak');
  screen.onKey('up');
  screen.onKey('up');
  assert.ok(screen.el.find('about-bio').classList.contains('focus'));
  assert.equal(screen.onKey('up'), true);
  screen.onKey('down');
  assert.equal(screen.onKey('left'), true);
  assert.equal(focused(screen), 'track Loner');
});

test('Left from the first chip returns to the track row; Left from a later chip moves along the row', async () => {
  const { screen } = await open('25667');
  screen.onKey('right');
  screen.onKey('down');
  screen.onKey('right');
  assert.equal(focused(screen), 'Album Rock');
  screen.onKey('left');
  assert.equal(focused(screen), 'Heavy Metal');
  screen.onKey('left');
  assert.equal(focused(screen), 'track End Of The Beginning');
});

test('with no review, Right from a track goes to the first chip', async () => {
  const { screen } = await open('30263');
  screen.onKey('right');
  assert.equal(focused(screen), 'Brooding');
});

test('with only facts (no review, style or mood), Right from a track stays on the track', async () => {
  const factsOnly = mc => ({ ...mc, Metadata: mc.Metadata.map(d => ({ ...d, summary: undefined, Style: undefined, Mood: undefined })) });
  const { screen } = await open('25667', { edit: factsOnly });
  assert.equal(fact(screen, 'Label'), 'Vertigo');
  assert.equal(screen.onKey('right'), true);
  assert.match(focused(screen), /^track /);
  assert.equal(screen.onKey('right'), true);
  assert.equal(screen.onKey('enter'), true);
  assert.ok(!panelOf(screen).classList.contains('open'));
});

test('a detail answer with no album shows no About and stops both loaders', async () => {
  const timers = fakeTimers();
  const { screen } = await open('25667', { edit: mc => ({ ...mc, Metadata: [] }), timers });
  await flush();
  timers.fire();
  assert.equal(screen.el.find('album-about'), null);
  assert.equal(screen.el.find('about-loader').classList.contains('on'), false);
  assert.equal(screen.el.find('similar-loader').classList.contains('on'), false);
});

test('with no About box, Right does nothing', async () => {
  const { screen } = await open('30246');
  assert.equal(screen.onKey('right'), true);
  assert.match(focused(screen), /^track /);
});

test('OK on a style chip opens the Albums library filtered by that style', async () => {
  const { screen, queries } = await open('25667');
  screen.onKey('right');
  screen.onKey('down');
  screen.onKey('enter');
  await flush();
  assert.equal(router.top().name, 'music');
  const filtered = queries.filter(q => q.style === '48472');
  assert.equal(filtered.length > 0, true);
  assert.equal(filtered[0].type, '9');
});

test('OK on a mood chip opens the Albums library filtered by that mood', async () => {
  const { screen, queries } = await open('30263');
  screen.onKey('right');
  screen.onKey('enter');
  await flush();
  assert.equal(router.top().name, 'music');
  const filtered = queries.filter(q => q.mood === '48490');
  assert.equal(filtered.length > 0, true);
  assert.equal(filtered[0].type, '9');
});

// The strip runs oldest first: ... Adore (30246, unmatched), Adore Demos II (30263), Machina II (30177), MACHINA (30203) ...
const toStrip = screen => {
  screen.onKey('up'); // list to buttons
  screen.onKey('up'); // buttons to strip
};

test("a strip move shows the new album's About this album", async () => {
  const { screen } = await open('30263');
  toStrip(screen);
  screen.onKey('right');
  await flush();
  assert.equal(screen.el.find('album-title').textContent, 'Machina II / The Friends and Enemies of Modern Music (Q101)');
  assert.equal(screen.el.all('album-about').length, 1);
  assert.equal(fact(screen, 'Label'), 'Q101');
  assert.equal(fact(screen, 'Critic rating'), '6');
  assert.equal(fact(screen, 'Released'), '2000-01-01');
});

test('About this album is a part: a loader after 100 ms, a fade when the detail lands', async () => {
  const timers = fakeTimers();
  const { screen, release } = await open('30263', { hold: ['30263'], timers });
  timers.fire();
  assert.equal(screen.el.find('about-loader').classList.contains('on'), true);
  assert.equal(screen.el.find('album-about'), null);
  release('30263');
  await flush();
  assert.equal(screen.el.find('about-loader').classList.contains('on'), false);
  assert.equal(screen.el.find('album-about').classList.contains('on'), true);
});

test('a strip move starts the About part again: it fades out and its loader shows until the new detail lands', async () => {
  const timers = fakeTimers();
  const { screen, release } = await open('30263', { hold: ['30177'], timers });
  toStrip(screen);
  screen.onKey('right');
  await flush();
  assert.equal(screen.el.find('album-about'), null);
  timers.fire();
  assert.equal(screen.el.find('about-loader').classList.contains('on'), true);
  release('30177');
  await flush();
  assert.equal(screen.el.find('about-loader').classList.contains('on'), false);
  assert.equal(screen.el.find('album-about').classList.contains('on'), true);
});

test('a strip move refills the About box: the same review and chip elements show the new album', async () => {
  const { screen } = await open('30177');
  const bio = screen.el.find('about-bio');
  const chips = screen.el.all('about-chip');
  const review = bio
    .all('about-para')
    .map(p => p.textContent)
    .join('\n');
  toStrip(screen);
  screen.onKey('right');
  await flush();
  assert.equal(screen.el.find('album-title').textContent, 'MACHINA/the machines of God');
  assert.equal(screen.el.find('about-bio'), bio);
  assert.equal(screen.el.all('about-chip')[0], chips[0]);
  assert.notEqual(
    bio
      .all('about-para')
      .map(p => p.textContent)
      .join('\n'),
    review,
  );
});

test('a strip move to an unmatched album removes the box', async () => {
  const { screen } = await open('30263');
  toStrip(screen);
  screen.onKey('left');
  await flush();
  assert.equal(screen.el.find('album-title').textContent, 'Adore');
  assert.equal(side(screen).children.length, 0);
});

test('a late About answer for the old album never shows', async () => {
  const { screen, release } = await open('30263', { hold: ['30263'] });
  toStrip(screen);
  screen.onKey('right');
  await flush();
  release('30263');
  await flush();
  assert.equal(screen.el.all('album-about').length, 1);
  assert.equal(fact(screen, 'Label'), 'Q101');
});

test('a late About answer for the old album does not bring back a box the new unmatched album should not show', async () => {
  const { screen, release } = await open('30263', { hold: ['30263'] });
  toStrip(screen);
  screen.onKey('left');
  await flush();
  release('30263');
  await flush();
  assert.equal(side(screen).children.length, 0);
});

// Ticket 08: About this album takes the column Similar albums left. The text stays 28 px; the box shows more lines than the old six.
test('a long review shows more than the old six lines of text (120 characters) and still opens the full text', async () => {
  const { screen } = await open('25667');
  const shown = screen.el
    .find('about-bio')
    .all('about-para')
    .map(p => p.textContent)
    .join('\n');
  assert.ok(shown.length > 240, 'shown ' + shown.length);
  screen.onKey('right');
  screen.onKey('enter');
  assert.ok(screen.el.find('text-panel').classList.contains('open'));
});

// Ticket 14: the right column runs down beside the Similar albums grid, so the review shows about twice the old twelve lines.
test('a long review shows more than 480 characters, about twenty lines, beside the grid', async () => {
  const { screen } = await open('25667');
  const shown = screen.el
    .find('about-bio')
    .all('about-para')
    .map(p => p.textContent)
    .join('\n');
  assert.ok(shown.length > 480, 'shown ' + shown.length);
  assert.ok(shown.endsWith('…'));
});

test('the review box keeps 28 px text and clamps to at least 20 lines inside the column', () => {
  const css = readFileSync(new URL('../app/css/app.css', import.meta.url), 'utf8');
  const rule = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].find(m => m[1].trim() === '.album-side .about-bio');
  assert.ok(rule, 'rule exists');
  assert.match(rule[2], /font-size:\s*28px/);
  const lines = Number(/-webkit-line-clamp:\s*(\d+)/.exec(rule[2])[1]);
  assert.ok(lines >= 20, 'clamp ' + lines);
  // Paragraph gaps add height, so a px max-height would cut the last line; the clamp ends the text with an ellipsis.
  assert.match(rule[2], /max-height:\s*none/);
});
