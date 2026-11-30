import assert from 'node:assert/strict';
import { test } from 'node:test';
import { present } from '../app/js/present.js';

const episode = {
  type: 'episode',
  title: 'Pilot',
  grandparentTitle: 'Lost',
  parentIndex: 2,
  index: 5,
  duration: 2640000,
  viewOffset: 660000,
  originallyAvailableAt: '2005-10-12',
  thumb: '/ep/thumb',
  art: '/ep/art',
  grandparentThumb: '/show/thumb',
  parentThumb: '/season/thumb',
  grandparentArt: '/show/art',
};
const season = {
  type: 'season',
  title: 'Season 2',
  thumb: '/season/thumb',
  parentThumb: '/show/thumb',
  art: '/season/art',
  grandparentArt: '/show/art',
  leafCount: 24,
};
const show = {
  type: 'show',
  title: 'Lost',
  year: 2004,
  contentRating: 'TV-14',
  childCount: 6,
  thumb: '/show/thumb',
  art: '/show/art',
  leafCount: 8,
  viewedLeafCount: 3,
};
const movie = {
  type: 'movie',
  title: 'Heat',
  year: 1995,
  contentRating: 'R',
  duration: 10200000,
  audienceRating: 8.25,
  thumb: '/m/thumb',
  art: '/m/art',
};

test('episode in poster kind shows the show poster, show title and label with title', () => {
  const p = present(episode, 'poster');
  assert.equal(p.art, '/show/thumb');
  assert.equal(p.title, 'Lost');
  assert.equal(p.subtitle, 'S2 · E5  Pilot');
  assert.equal(p.progress, 0.25);
  assert.equal(p.badge, '');
});

test('episode in wide kind shows the episode still', () => {
  const p = present(episode, 'wide');
  assert.equal(p.art, '/ep/thumb');
  assert.equal(p.title, 'Lost');
  assert.equal(p.subtitle, 'S2 · E5  Pilot');
});

test('episode in episode kind shows its own title and label with minutes', () => {
  const p = present(episode, 'episode');
  assert.equal(p.art, '/ep/thumb');
  assert.equal(p.title, 'Pilot');
  assert.equal(p.subtitle, 'S2 · E5  ·  44m');
});

test('season art and subtitle', () => {
  const p = present(season, 'poster');
  assert.equal(p.art, '/season/thumb');
  assert.equal(p.title, 'Season 2');
  assert.equal(p.subtitle, '24 episodes');
  assert.equal(present({ ...season, thumb: '' }, 'poster').art, '/show/thumb');
  assert.equal(present({ ...season, leafCount: 0 }, 'poster').subtitle, '');
});

test('show badge counts unwatched episodes, check when all viewed', () => {
  assert.equal(present(show, 'poster').badge, '5');
  assert.equal(present({ ...show, viewedLeafCount: 8 }, 'poster').badge, '✓');
});

test('movie badge: check when watched, none when partly watched', () => {
  assert.equal(present({ ...movie, viewCount: 1 }, 'poster').badge, '✓');
  assert.equal(present({ ...movie, viewCount: 1, viewOffset: 5000 }, 'poster').badge, '');
  assert.equal(present(movie, 'poster').badge, '');
});

test('hero art for an episode and a season is the show art', () => {
  assert.equal(present(episode, 'hero').art, '/show/art');
  assert.equal(present(season, 'hero').art, '/show/art');
  assert.equal(present(season, 'detail').art, '/show/art');
  assert.equal(present(show, 'hero').art, '/show/art');
  assert.equal(present(movie, 'detail').art, '/m/art');
});

test('meta for an episode, a show and a movie', () => {
  assert.equal(present(episode, 'detail').meta, 'S2 · E5  ·  2005  ·  44m');
  assert.equal(present(show, 'detail').meta, '2004  ·  TV-14  ·  6 seasons');
  assert.equal(present(movie, 'detail').meta, '1995  ·  R  ·  2h 50m  ·  ★ 8.3');
});

test('logo is the clearLogo path in hero and detail, empty otherwise', () => {
  const withLogo = {
    ...movie,
    Image: [
      { type: 'background', url: '/bg' },
      { type: 'clearLogo', url: '/logo' },
    ],
  };
  assert.equal(present(withLogo, 'hero').logo, '/logo');
  assert.equal(present(movie, 'hero').logo, '');
});

test('detail subtitle is the episode label with title, or the tagline', () => {
  assert.equal(present(episode, 'detail').subtitle, 'S2 · E5   Pilot');
  assert.equal(present({ ...movie, tagline: 'A told story' }, 'detail').subtitle, 'A told story');
});

test('unused fields are empty or zero', () => {
  const p = present(movie, 'poster');
  assert.deepEqual(p, { art: '/m/thumb', look: null, logo: '', title: 'Heat', subtitle: '1995', meta: '', badge: '', progress: 0 });
});

test('music tiles show no played check', () => {
  for (const type of ['album', 'artist', 'track', 'playlist']) {
    assert.equal(present({ type, title: 'X', viewCount: 3, thumb: '/t' }, 'poster').badge, '', type);
    assert.equal(present({ type, title: 'X', viewCount: 3, thumb: '/t' }, 'grid').badge, '', type);
  }
});

test('movie and episode tiles keep the played check', () => {
  assert.equal(present({ type: 'movie', title: 'Heat', viewCount: 1 }, 'poster').badge, '✓');
  assert.equal(present({ type: 'episode', title: 'Pilot', viewCount: 1 }, 'wide').badge, '✓');
});
