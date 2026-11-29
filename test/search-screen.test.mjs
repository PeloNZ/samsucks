import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installFakeDom } from './fake-dom.mjs';

installFakeDom();
const { SearchScreen } = await import('../app/js/screens/search.js');

test('Up on the search input is left to the app, so the chip can take focus', () => {
  const screen = SearchScreen();
  assert.equal(screen.onKey('up'), false);
});

test('the search input invites music as well as movies and shows', () => {
  const screen = SearchScreen();
  assert.equal(screen.el.find('search-input').placeholder, 'Search movies, shows and music');
});
