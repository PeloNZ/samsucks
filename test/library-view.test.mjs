import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRegistry } from '../app/js/features/registry.js';
import {
  canJumpByLetter,
  clearFilters,
  cycleSort,
  defaultView,
  dropMissing,
  flipDirection,
  sameFilters,
  setFilter,
  viewKey,
  viewLabels,
  viewParams,
} from '../app/js/library-view.js';

test('default view of a movie section is A-Z ascending with no filter', () => {
  const view = defaultView('movie');
  assert.deepEqual(viewParams(view), { sort: 'titleSort' });
  assert.deepEqual(viewLabels(view), { sort: 'A–Z ▲', filters: [] });
});

test('a descending sort sends key:desc and the label shows ▼', () => {
  const view = { ...defaultView('movie'), sort: 'rating', desc: true };
  assert.deepEqual(viewParams(view), { sort: 'rating:desc' });
  assert.equal(viewLabels(view).sort, 'Critic rating ▼');
});

test('ascending rating sends the bare key', () => {
  const view = { ...defaultView('movie'), sort: 'rating', desc: false };
  assert.deepEqual(viewParams(view), { sort: 'rating' });
  assert.equal(viewLabels(view).sort, 'Critic rating ▲');
});

test('every filter adds its parameter and its label', () => {
  const view = {
    ...defaultView('movie'),
    sort: 'rating',
    desc: true,
    filters: {
      unwatched: true,
      genre: { key: '11', title: 'Comedy' },
      contentRating: { key: 'PG', title: 'PG' },
      collection: { key: '31', title: 'Disney' },
    },
  };
  assert.deepEqual(viewParams(view), {
    sort: 'rating:desc',
    unwatched: '1',
    genre: '11',
    contentRating: 'PG',
    collection: '31',
  });
  assert.deepEqual(viewLabels(view), {
    sort: 'Critic rating ▼',
    filters: ['Unwatched only', 'Comedy', 'PG', 'Disney'],
  });
});

test('a section that declares no filters gives no filter parameters', () => {
  const reg = createRegistry([{ id: 'p', sections: { photo: { sorts: [{ key: 'addedAt', label: 'Added', natural: 'desc' }] } } }]);
  const view = { ...defaultView('photo', reg), filters: { genre: { key: '11', title: 'Comedy' }, unwatched: true } };
  assert.deepEqual(viewParams(view, reg), { sort: 'addedAt:desc' });
  assert.deepEqual(viewLabels(view, reg).filters, []);
});

test('the store key names the Home user, server and section', () => {
  assert.equal(viewKey({ userId: 7, serverId: 'abc', sectionKey: '3' }), 'lib.7.abc.3');
});

test('flipDirection reverses the direction and keeps the field', () => {
  const view = flipDirection(defaultView('movie'));
  assert.deepEqual(viewParams(view), { sort: 'titleSort:desc' });
  assert.deepEqual(viewParams(flipDirection(view)), { sort: 'titleSort' });
});

test('cycleSort walks the four sorts in order, each in its natural direction, and wraps', () => {
  let view = defaultView('movie');
  const seen = [];
  for (let i = 0; i < 4; i++) {
    view = cycleSort(view);
    seen.push(viewParams(view).sort);
  }
  assert.deepEqual(seen, ['addedAt:desc', 'originallyAvailableAt:desc', 'rating:desc', 'titleSort']);
});

test('cycleSort resets a flipped direction to the natural one', () => {
  const flipped = flipDirection({ ...defaultView('movie'), sort: 'addedAt', desc: true });
  assert.equal(viewParams(flipped).sort, 'addedAt');
  assert.equal(viewParams(cycleSort(flipped)).sort, 'originallyAvailableAt:desc');
  const az = flipDirection(defaultView('movie'));
  assert.equal(viewParams(cycleSort(az)).sort, 'addedAt:desc');
});

test('setFilter sets a value or a flag and keeps the others; null or false clears one', () => {
  let view = setFilter(defaultView('movie'), 'genre', { key: '11', title: 'Comedy' });
  view = setFilter(view, 'unwatched', true);
  assert.deepEqual(viewParams(view), { sort: 'titleSort', unwatched: '1', genre: '11' });
  view = setFilter(view, 'genre', null);
  assert.deepEqual(viewParams(view), { sort: 'titleSort', unwatched: '1' });
  view = setFilter(view, 'unwatched', false);
  assert.deepEqual(viewParams(view), { sort: 'titleSort' });
});

test('clearFilters drops every filter and keeps the sort', () => {
  const view = clearFilters({
    ...defaultView('movie'),
    sort: 'rating',
    desc: true,
    filters: { unwatched: true, genre: { key: '11', title: 'Comedy' } },
  });
  assert.deepEqual(viewParams(view), { sort: 'rating:desc' });
});

test('these functions return a new view and leave the old one unchanged', () => {
  const view = defaultView('movie');
  flipDirection(view);
  cycleSort(view);
  setFilter(view, 'unwatched', true);
  assert.deepEqual(view, defaultView('movie'));
});

test('letter jump runs only for A-Z ascending with no filter on', () => {
  const az = defaultView('movie');
  assert.equal(canJumpByLetter(az), true);
  assert.equal(canJumpByLetter(flipDirection(az)), false);
  assert.equal(canJumpByLetter(cycleSort(az)), false);
  assert.equal(canJumpByLetter(setFilter(az, 'unwatched', true)), false);
  assert.equal(canJumpByLetter(setFilter(setFilter(az, 'unwatched', true), 'unwatched', false)), true);
});

test('dropMissing drops a saved value that the list no longer holds and keeps the rest', () => {
  const view = {
    ...defaultView('movie'),
    filters: {
      unwatched: true,
      genre: { key: '11', title: 'Comedy' },
      contentRating: { key: 'PG', title: 'PG' },
      collection: { key: '31', title: 'Disney' },
    },
  };
  const lists = {
    genre: [{ key: '12', title: 'Drama' }],
    contentRating: [{ key: 'PG', title: 'PG' }],
  };
  assert.deepEqual(dropMissing(view, lists).filters, {
    unwatched: true,
    contentRating: { key: 'PG', title: 'PG' },
    collection: { key: '31', title: 'Disney' },
  });
});

test('sameFilters ignores key order and tells a changed value, a missing id and an extra id apart', () => {
  const drama = { key: '12', title: 'Drama' };
  assert.equal(sameFilters({ unwatched: true, genre: drama }, { genre: { key: '12', title: 'Drama' }, unwatched: true }), true);
  assert.equal(sameFilters({}, {}), true);
  assert.equal(sameFilters({ genre: drama }, { genre: { key: '11', title: 'Comedy' } }), false);
  assert.equal(sameFilters({ genre: drama }, { unwatched: true }), false);
  assert.equal(sameFilters({ genre: drama }, { genre: drama, unwatched: true }), false);
  assert.equal(sameFilters({ unwatched: true }, {}), false);
});

test('a sort with a descKey sends it for the descending order; ascending sends the key', () => {
  const key = 'artist.titleSort,album.titleSort,album.index';
  const descKey = 'artist.titleSort:desc,album.titleSort,album.index';
  const reg = { section: () => ({ sorts: [{ key, label: 'Artist', natural: 'asc', descKey }], filters: [] }) };
  assert.deepEqual(viewParams({ type: 'x', sort: key, desc: false, filters: {} }, reg), { sort: key });
  assert.deepEqual(viewParams({ type: 'x', sort: key, desc: true, filters: {} }, reg), { sort: descKey });
});
