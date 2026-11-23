import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRegistry } from '../app/js/features/registry.js';
import { defaultView, viewKey, viewLabels, viewParams } from '../app/js/library-view.js';

test('default view of a movie section is A-Z ascending with no filter', () => {
  const view = defaultView('movie');
  assert.deepEqual(viewParams(view), { sort: 'titleSort' });
  assert.deepEqual(viewLabels(view), { sort: 'A–Z ▲', filters: [] });
});

test('a descending sort sends key:desc and the label shows ▼', () => {
  const view = { ...defaultView('movie'), sort: 'rating', desc: true };
  assert.deepEqual(viewParams(view), { sort: 'rating:desc' });
  assert.equal(viewLabels(view).sort, 'Rating ▼');
});

test('ascending rating sends the bare key', () => {
  const view = { ...defaultView('movie'), sort: 'rating', desc: false };
  assert.deepEqual(viewParams(view), { sort: 'rating' });
  assert.equal(viewLabels(view).sort, 'Rating ▲');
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
    sort: 'Rating ▼',
    filters: ['Unwatched only', 'Comedy', 'PG', 'Disney'],
  });
});

test('a section that declares no filters gives no filter parameters', () => {
  const reg = createRegistry([
    { id: 'p', sections: { photo: { sorts: [{ key: 'addedAt', label: 'Added', natural: 'desc' }] } } },
  ]);
  const view = { ...defaultView('photo', reg), filters: { genre: { key: '11', title: 'Comedy' }, unwatched: true } };
  assert.deepEqual(viewParams(view, reg), { sort: 'addedAt:desc' });
  assert.deepEqual(viewLabels(view, reg).filters, []);
});

test('the store key names the Home user, server and section', () => {
  assert.equal(viewKey({ userId: 7, serverId: 'abc', sectionKey: '3' }), 'lib.7.abc.3');
});
