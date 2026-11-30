import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');

initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });

function fakeFetch(reply) {
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(String(url));
    return reply(String(url));
  };
  return calls;
}

const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
const item = { ratingKey: '100' };

function decision(code) {
  return { ok: true, text: async () => JSON.stringify({ MediaContainer: { generalDecisionCode: code, generalDecisionText: 'nope' } }) };
}

test('startTranscode runs /decision for the session, then returns the start.m3u8 URL', async () => {
  const calls = fakeFetch(() => decision(1000));
  const url = await server.startTranscode(item, { session: 's1', offsetMs: 90000, audioStreamID: 22 });
  assert.equal(calls.length, 1);
  assert.match(calls[0], /^http:\/\/pms:32400\/video\/:\/transcode\/universal\/decision\?/);
  assert.match(calls[0], /session=s1/);
  assert.match(url, /^http:\/\/pms:32400\/video\/:\/transcode\/universal\/start\.m3u8\?/);
  assert.match(url, /offset=90/);
});

test('startTranscode throws the server text when the decision code is 2000 or more', async () => {
  fakeFetch(() => decision(2000));
  await assert.rejects(server.startTranscode(item, { session: 's1' }), /nope/);
});

test('sidecarText throws when the server answers with an error status', async () => {
  fakeFetch(() => ({ ok: false, status: 404, text: async () => '<html>not found</html>' }));
  await assert.rejects(server.sidecarText('/library/streams/41'), /404/);
});

test('sidecarText fetches the stream file as UTF-8 text', async () => {
  const calls = fakeFetch(() => ({ ok: true, text: async () => 'subtitle body' }));
  assert.equal(await server.sidecarText('/library/streams/41'), 'subtitle body');
  assert.match(calls[0], /^http:\/\/pms:32400\/library\/streams\/41\?/);
  assert.match(calls[0], /encoding=utf-8/);
  assert.match(calls[0], /X-Plex-Token=tok/);
});

// The server's own token (a resource's accessToken) must not be confused with a plex.tv token.
const user = new Server({ uri: 'http://pms:32400', token: 'user-srv-token', name: 'pms', id: 'm1' });

function fakeFetchWithInit(reply) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), headers: (init && init.headers) || {} });
    return reply(String(url));
  };
  return calls;
}

const empty = { ok: true, text: async () => '' };

test('timeline and the other JSON requests carry the active user server token in a header', async () => {
  const calls = fakeFetchWithInit(() => empty);
  await user.timeline({ state: 'playing' });
  await user.scrobble('100');
  await user.get('/library/sections');
  assert.equal(calls.length, 3);
  for (const c of calls) assert.equal(c.headers['X-Plex-Token'], 'user-srv-token');
});

test('timeline is a POST that returns the answer, and scrobble is a PUT', async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ method: init.method, path: new URL(String(url)).pathname });
    return { ok: true, text: async () => JSON.stringify({ MediaContainer: { playbackState: 'complete' } }) };
  };
  const answer = await user.timeline({ state: 'playing' });
  await user.scrobble('100');
  assert.deepEqual(calls, [
    { method: 'POST', path: '/:/timeline' },
    { method: 'PUT', path: '/:/scrobble' },
  ]);
  assert.equal(answer.MediaContainer.playbackState, 'complete');
});

test('timeline resolves when the request fails: playback goes on without it', async () => {
  globalThis.fetch = async () => {
    throw new Error('network down');
  };
  assert.equal(await user.timeline({ state: 'playing' }), undefined);
});

// The detail page's watched toggle logs a failed scrobble, so the failure must reach the caller.
test('scrobble rejects when the request fails', async () => {
  globalThis.fetch = async () => {
    throw new Error('network down');
  };
  await assert.rejects(user.scrobble('100'));
});

test('the decision call and the start.m3u8 URL both carry the active user server token in the query', async () => {
  const calls = fakeFetchWithInit(() => decision(1000));
  const url = await user.startTranscode(item, { session: 's1' });
  assert.match(calls[0].url, /\/decision\?/);
  assert.match(calls[0].url, /[?&]X-Plex-Token=user-srv-token(&|$)/);
  assert.match(url, /[?&]X-Plex-Token=user-srv-token(&|$)/);
});

test('image and direct-play URLs carry the active user server token in the query', () => {
  assert.match(user.image('/library/metadata/100/thumb/1', 216, 324), /[?&]X-Plex-Token=user-srv-token(&|$)/);
  assert.match(user.url('/library/parts/9/file.mkv'), /[?&]X-Plex-Token=user-srv-token(&|$)/);
});

test('the subtitle file request carries the active user server token in the query', async () => {
  const calls = fakeFetchWithInit(() => ({ ok: true, text: async () => 'x' }));
  await user.sidecarText('/library/streams/41');
  assert.match(calls[0].url, /[?&]X-Plex-Token=user-srv-token(&|$)/);
});

// Section types movie, show, artist and photo, and hub types movie, artist and mixed, are
// values a real server sends. The spec types them as plain strings with no list: unofficial.
const json = body => ({ ok: true, text: async () => JSON.stringify({ MediaContainer: body }) });
const freshServer = () => new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });

test('sections keeps only the types a feature declares', async () => {
  fakeFetch(() => json({ Directory: [{ type: 'movie' }, { type: 'show' }, { type: 'artist' }, { type: 'photo' }] }));
  const found = await freshServer().sections();
  assert.deepEqual(
    found.map(d => d.type),
    ['movie', 'show', 'artist'],
  );
});

test('a mixed hub loses items whose type no feature declares; a hub left empty is dropped', async () => {
  fakeFetch(() =>
    json({
      Hub: [
        {
          type: 'mixed',
          size: 2,
          Metadata: [
            { type: 'movie', title: 'M' },
            { type: 'mood', title: 'A' },
          ],
        },
        { type: 'mixed', size: 1, Metadata: [{ type: 'mood', title: 'A' }] },
        { type: 'mood', size: 1, Metadata: [{ type: 'mood', title: 'A' }] },
      ],
    }),
  );
  const found = await freshServer().search('x');
  assert.equal(found.length, 1);
  assert.deepEqual(
    found[0].Metadata.map(m => m.title),
    ['M'],
  );
});

test('the main Home shows no music: music hubs are dropped and music items leave a mixed hub', async () => {
  fakeFetch(() =>
    json({
      Hub: [
        { hubIdentifier: 'home.movies', type: 'movie', size: 1, Metadata: [{ type: 'movie', title: 'M' }] },
        { hubIdentifier: 'music.recent', type: 'album', size: 1, Metadata: [{ type: 'album', title: 'Al' }] },
        { hubIdentifier: 'music.artists', type: 'artist', size: 1, Metadata: [{ type: 'artist', title: 'Ar' }] },
        { hubIdentifier: 'music.tracks', type: 'track', size: 1, Metadata: [{ type: 'track', title: 'T' }] },
        {
          hubIdentifier: 'home.mixed',
          type: 'mixed',
          size: 3,
          Metadata: [
            { type: 'show', title: 'S' },
            { type: 'album', title: 'Al' },
            { type: 'track', title: 'T' },
          ],
        },
      ],
    }),
  );
  const found = await freshServer().hubs();
  assert.deepEqual(
    found.map(hub => [hub.hubIdentifier, hub.Metadata.map(m => m.title)]),
    [
      ['home.movies', ['M']],
      ['home.mixed', ['S']],
    ],
  );
});

test("sectionHubs keeps a section's own hubs in server order, music included, and drops empty ones", async () => {
  const calls = fakeFetch(() =>
    json({
      Hub: [
        { hubIdentifier: 'music.recent.added', type: 'album', size: 1, Metadata: [{ type: 'album', title: 'Al' }] },
        { hubIdentifier: 'music.empty', type: 'album', size: 0 },
        { hubIdentifier: 'music.artists', type: 'artist', size: 1, Metadata: [{ type: 'artist', title: 'Ar' }] },
      ],
    }),
  );
  const found = await freshServer().sectionHubs('5');
  assert.match(calls[0], /^http:\/\/pms:32400\/hubs\/sections\/5\?/);
  assert.deepEqual(
    found.map(hub => hub.hubIdentifier),
    ['music.recent.added', 'music.artists'],
  );
});

test('items sends a descending sort as field:desc and an ascending sort as the bare field', async () => {
  const calls = fakeFetch(() => json({ totalSize: 0, size: 0 }));
  await freshServer().items('1', 0, 140, { sort: 'rating:desc', type: 1 });
  await freshServer().items('1', 0, 140, { sort: 'rating', type: 1 });
  assert.match(calls[0], /^http:\/\/pms:32400\/library\/sections\/1\/all\?/);
  assert.match(calls[0], /[?&]sort=rating%3Adesc(&|$)/);
  assert.match(calls[1], /[?&]sort=rating(&|$)/);
});

test('items sends the filter parameters it is given', async () => {
  const calls = fakeFetch(() => json({ totalSize: 0, size: 0 }));
  await freshServer().items('1', 0, 140, { sort: 'titleSort', type: 1, unwatched: '1' });
  assert.match(calls[0], /[?&]unwatched=1(&|$)/);
});

test('filterValues asks the section route of the filter with the active token and returns key and title', async () => {
  const calls = fakeFetch(() =>
    json({
      size: 2,
      Directory: [
        { key: '11', title: 'Comedy', fastKey: '/x' },
        { key: '12', title: 'Drama' },
      ],
    }),
  );
  let headers;
  const inner = globalThis.fetch;
  globalThis.fetch = (url, init) => {
    headers = init.headers;
    return inner(url);
  };
  const values = await freshServer().filterValues('1', 'contentRating');
  assert.match(calls[0], /^http:\/\/pms:32400\/library\/sections\/1\/contentRating(\?|$)/);
  assert.equal(headers['X-Plex-Token'], 'tok');
  assert.deepEqual(values, [
    { key: '11', title: 'Comedy' },
    { key: '12', title: 'Drama' },
  ]);
});

test('playlists asks for audio playlists, one page, and returns the total and items', async () => {
  const calls = fakeFetch(() => json({ size: 2, totalSize: 9, Metadata: [{ ratingKey: '1' }, { ratingKey: '2' }] }));
  const res = await freshServer().playlists(140, 140);
  assert.match(calls[0], /^http:\/\/pms:32400\/playlists\?/);
  assert.match(calls[0], /[?&]playlistType=audio(&|$)/);
  assert.match(calls[0], /X-Plex-Container-Start=140(&|$)/);
  assert.match(calls[0], /X-Plex-Container-Size=140(&|$)/);
  assert.equal(res.total, 9);
  assert.deepEqual(
    res.items.map(i => i.ratingKey),
    ['1', '2'],
  );
});

test('createPlayQueue with a playlistID sends playlistID and no uri', async () => {
  let sent;
  globalThis.fetch = async (url, init) => {
    sent = { url: String(url), method: init.method };
    return json({ playQueueID: 1186, Metadata: [] });
  };
  await freshServer().createPlayQueue({ playlistID: '83597', key: '/library/metadata/32271', shuffle: true });
  assert.equal(sent.method, 'POST');
  assert.match(sent.url, /^http:\/\/pms:32400\/playQueues\?/);
  assert.match(sent.url, /[?&]type=audio(&|$)/);
  assert.match(sent.url, /[?&]playlistID=83597(&|$)/);
  assert.match(sent.url, /[?&]shuffle=1(&|$)/);
  assert.doesNotMatch(sent.url, /uri=/);
});

test('playlistItems reads the playlist tracks', async () => {
  const calls = fakeFetch(() => json({ size: 1, Metadata: [{ ratingKey: '32271' }] }));
  const tracks = await freshServer().playlistItems('83597');
  assert.match(calls[0], /^http:\/\/pms:32400\/playlists\/83597\/items(\?|$)/);
  assert.equal(tracks[0].ratingKey, '32271');
});

test('sectionHubs asks for the station hub only when told to (includeStations=1)', async () => {
  const calls = fakeFetch(() => json({ Hub: [] }));
  await freshServer().sectionHubs('5');
  await freshServer().sectionHubs('5', { stations: true });
  assert.doesNotMatch(calls[0], /includeStations/);
  assert.match(calls[1], /[?&]includeStations=1(&|$)/);
});

test('search keeps the artist, album and track hubs of a result, beside video hubs, and drops other types', async () => {
  const body = readFileSync(new URL('./fixtures/music/search-hubs.json', import.meta.url), 'utf8');
  fakeFetch(() => json(JSON.parse(body).MediaContainer));
  const found = await freshServer().search('love');
  assert.deepEqual(
    found.map(hub => hub.type),
    ['artist', 'album', 'track', 'movie'],
  );
});

test('a search with no music hit keeps no music hub', async () => {
  fakeFetch(() =>
    json({
      Hub: [
        { type: 'movie', title: 'Movies', size: 1, Metadata: [{ type: 'movie', title: 'M' }] },
        { type: 'artist', title: 'Artists', size: 0 },
      ],
    }),
  );
  const found = await freshServer().search('m');
  assert.deepEqual(
    found.map(hub => hub.type),
    ['movie'],
  );
});

test('firstCharacters asks for the letter index of a section with its type and returns [{ title, size }]', async () => {
  const body = readFileSync(new URL('./fixtures/library-filters/first-characters.json', import.meta.url), 'utf8');
  const calls = fakeFetch(() => json(JSON.parse(body).MediaContainer));
  const letters = await freshServer().firstCharacters('1', 1);
  assert.match(calls[0], /^http:\/\/pms:32400\/library\/sections\/1\/firstCharacter\?/);
  assert.match(calls[0], /[?&]type=1(&|$)/);
  assert.deepEqual(letters, [
    { title: 'A', size: 4 },
    { title: 'B', size: 7 },
    { title: 'T', size: 2 },
  ]);
});

test('firstCharacters returns [] for an answer with no Directory', async () => {
  fakeFetch(() => json({ size: 0 }));
  assert.deepEqual(await freshServer().firstCharacters('1', 1), []);
});

test('filterValues sends the item type when given, so an album list and an artist list differ', async () => {
  const calls = fakeFetch(() => json({ Directory: [] }));
  await freshServer().filterValues('5', 'genre', 9);
  await freshServer().filterValues('1', 'genre');
  assert.match(calls[0], /\/library\/sections\/5\/genre\?.*type=9/);
  assert.doesNotMatch(calls[1], /type=/);
});

test('artistByName reads past the first 50 substring matches to find the exact name', async () => {
  // "Hum" also matches 60 longer names; the exact "Hum" sorts after them.
  const others = Array.from({ length: 60 }, (_, i) => ({ ratingKey: String(100 + i), type: 'artist', title: 'Humble ' + i }));
  const all = others.concat([{ ratingKey: '999', type: 'artist', title: 'Hum' }]);
  const starts = [];
  globalThis.fetch = async url => {
    const u = new URL(String(url));
    const start = Number(u.searchParams.get('X-Plex-Container-Start'));
    const size = Number(u.searchParams.get('X-Plex-Container-Size'));
    starts.push(start);
    const mc = { size: Math.min(size, all.length - start), totalSize: all.length, Metadata: all.slice(start, start + size) };
    return { ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) };
  };
  const found = await server.artistByName(5, 'Hum');
  assert.equal(found && found.ratingKey, '999');
  assert.deepEqual(starts, [0, 50]);
});
