import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installFakeDom } from './fake-dom.mjs';

installFakeDom();
const { SearchScreen } = await import('../app/js/screens/search.js');
const { Server } = await import('../app/js/plex/server.js');
const { initClient } = await import('../app/js/plex/client.js');
const { initMusic, music } = await import('../app/js/music/session.js');
const { session } = await import('../app/js/session.js');
const router = await import('../app/js/router.js');
const { playAlbum } = await import('./play-album.mjs');

test('Up on the search input is left to the app, so the chip can take focus', () => {
  const screen = SearchScreen();
  assert.equal(screen.onKey('up'), false);
});

test('Play and Play/Pause on the search input are left to the app, so the stored queue can resume', () => {
  const screen = SearchScreen();
  assert.equal(screen.onKey('play'), false);
  assert.equal(screen.onKey('playpause'), false);
});

test('the search input invites music as well as movies and shows', () => {
  const screen = SearchScreen();
  assert.equal(screen.el.find('search-input').placeholder, 'Search movies, shows and music');
});

test('a search row of albums shows the note mark on the playing album, and a change moves it', async () => {
  initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  initMusic({
    getServer: () => server,
    getUserId: () => 7,
    store: { get: (_k, fallback) => fallback, set() {} },
    createAudio: () => ({ open() {}, stop() {}, pause() {}, resume() {}, restart() {}, seek() {}, time: () => 0 }),
    doc: { hidden: false, addEventListener() {} },
  });
  const albums = ['a1', 'a2', 'a3'].map(k => ({
    ratingKey: k,
    type: 'album',
    title: 'Album ' + k,
    parentTitle: 'Artist',
    thumb: '/t/' + k,
  }));
  server.search = async () => [{ title: 'Albums', type: 'album', Metadata: albums }];
  const screen = SearchScreen();
  const input = screen.el.find('search-input');
  input.value = 'album';
  input.listeners.keydown({ keyCode: 13 });
  await new Promise(resolve => setImmediate(resolve));
  const marks = () =>
    screen.el
      .all('tile-note')
      .filter(n => n.classList.contains('on'))
      .map(n => n.parentNode.parentNode.find('tile-cap').textContent);
  assert.equal(screen.el.all('tile-cap').length > 0, true);
  assert.deepEqual(marks(), []);
  await playAlbum(music, 'a2');
  assert.deepEqual(marks(), ['Album a2']);
  await playAlbum(music, 'a3');
  assert.deepEqual(marks(), ['Album a3']);
  screen.destroy();
});

test('Play on a focused movie result with music stopped plays the video', async () => {
  initClient({ store: { get: (_key, fallback) => fallback, set() {} }, device: { platform: 'Web', model: 'Browser', name: 'SamSUCKS' } });
  const server = new Server({ uri: 'http://pms:32400', token: 'tok', name: 'pms', id: 'm1' });
  session.server = server;
  server.search = async () => [
    { title: 'Movies', type: 'movie', Metadata: [{ ratingKey: '9', type: 'movie', title: 'Alien', thumb: '/t/9' }] },
  ];
  const screen = SearchScreen();
  const input = screen.el.find('search-input');
  input.value = 'alien';
  input.listeners.keydown({ keyCode: 13 });
  await new Promise(resolve => setImmediate(resolve));
  screen.onKey('down'); // from the input to the first row
  router.init({ appendChild() {}, removeChild() {} });
  assert.equal(screen.onKey('play'), true);
  assert.equal(router.top().name, 'player');
});
