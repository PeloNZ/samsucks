// The album page (layout L3): cover, title, "Artist · year", Play and Shuffle, a pooled track list and an empty right column. Focus opens on track 1.
// The playlist page shares the track list: a playlist's cover, title, tracks and numbering, with focus on Play and no right column.
// Play, Shuffle and Enter on a track start the music session and open now-playing; the playing track's row has a marker.
import { h, setHtml, setText, setTransform, toggleClass } from '../util/dom.js';
import { playArrow, shuffle as shuffleIcon } from '../ui/icons.js';
import { createPool } from '../ui/pool.js';
import { useAmbience } from '../ui/backdrop.js';
import { clock, isMultiDisc, trackCount, trackLabel } from '../util/format.js';
import { session } from '../session.js';
import { music } from '../music/session.js';
import { playMusic } from '../nav.js';
import { error } from '../util/log.js';

const COVER = 600;
const ROW_H = 64;
const LIST_H = 576; // nine rows
const POOL = LIST_H / ROW_H + 2;

/**
 * What a track page needs from its source.
 * @typedef {object} TrackPageSource
 * @property {string} name                        Screen name.
 * @property {string} cover                       Plex image path.
 * @property {string} title
 * @property {string} meta
 * @property {() => Promise<any[]>} load          The tracks, in display order.
 * @property {(track: any, now: any, from: import('../music/session.js').QueueSource) => boolean} isPlaying
 *   True when `now`, the playing queue item of the queue made from `from`, is this track of this page.
 * @property {(track: any, i: number) => string | number} number  The number column of the track at position `i`.
 * @property {(track: any) => string} artist      The artist column.
 * @property {{ kind: 'album' | 'playlist', item: any }} play  The source `music.play` takes.
 * @property {boolean} [album]                      Album layout: focus opens on the first track and a right column sits beside the tracks.
 */

/** The album page. */
export function AlbumScreen(album) {
  let multiDisc = false;
  return TrackPage({
    name: 'album',
    cover: album.thumb,
    title: album.title,
    meta: [album.parentTitle, album.year].filter(Boolean).join(' · '),
    async load() {
      const tracks = await session.server.children(album.ratingKey);
      multiDisc = isMultiDisc(tracks);
      return tracks;
    },
    // The playing track is on this album and has this track's ratingKey.
    isPlaying: (t, now) => now.ratingKey === t.ratingKey && now.parentRatingKey === album.ratingKey,
    number: t => trackLabel(t, multiDisc),
    artist: t => (t.originalTitle && t.originalTitle !== t.grandparentTitle ? t.originalTitle : ''),
    play: { kind: 'album', item: album },
    album: true,
  });
}

/** The playlist page: tracks from any albums, numbered by place, each with its artist. */
export function PlaylistScreen(playlist) {
  return TrackPage({
    name: 'playlist',
    cover: playlist.composite || playlist.thumb,
    title: playlist.title,
    meta: trackCount(playlist.leafCount || 0),
    load: () => session.server.playlistItems(playlist.ratingKey),
    isPlaying: (t, now, from) => from.kind === 'playlist' && from.item.ratingKey === playlist.ratingKey && now.ratingKey === t.ratingKey,
    number: (_t, i) => i + 1,
    artist: t => t.grandparentTitle || '',
    play: { kind: 'playlist', item: playlist },
  });
}

/** @param {TrackPageSource} src */
function TrackPage(src) {
  const el = h('div', src.album ? 'screen album album-l3' : 'screen album');
  const ambience = useAmbience();
  const cover = h('img', 'album-cover', el);
  cover.src = session.server.image(src.cover, COVER, COVER);
  const info = h('div', 'album-info', el);
  h('h1', 'album-title', info).textContent = src.title;
  h('div', 'album-meta', info).textContent = src.meta;
  const buttons = h('div', 'album-buttons', info);
  const iconButton = (label, icon) => {
    const b = h('div', 'btn btn-icon album-button', buttons);
    b.setAttribute('role', 'button');
    b.setAttribute('aria-label', label);
    setHtml(b, icon);
    return b;
  };
  const play = iconButton('Play', playArrow);
  const shuffle = iconButton('Shuffle', shuffleIcon);

  const list = h('div', 'track-list', info);
  list.style.height = LIST_H + 'px';
  if (src.album) h('div', 'album-side', el); // tickets 10 and 11 fill it
  const track = h('div', 'track-track', list);
  const rows = [];
  for (let i = 0; i < POOL; i++) {
    const row = h('div', 'track-row', track);
    rows.push({
      el: row,
      index: -1,
      num: h('span', 'track-num', row),
      title: h('span', 'track-title', row),
      artist: h('span', 'track-artist', row),
      time: h('span', 'track-time', row),
    });
    row.style.visibility = 'hidden';
  }

  /** @type {any[]} */
  let tracks = [];
  let zone = src.album ? 'list' : 'buttons'; // 'buttons' or 'list'
  let button = 0; // 0 Play, 1 Shuffle
  let focus = 0; // focused track

  function isPlaying(t) {
    const now = music.current();
    const from = music.source();
    return !!now && !!from && src.isPlaying(t, now, from);
  }

  function markPlaying() {
    for (const row of rows) toggleClass(row.el, 'playing', row.index >= 0 && isPlaying(tracks[row.index]));
  }

  function fill(slot, i) {
    const row = rows[slot];
    const t = tracks[i];
    row.index = i;
    toggleClass(row.el, 'playing', isPlaying(t));
    row.el.style.visibility = '';
    setTransform(row.el, 'translateY(' + i * ROW_H + 'px)');
    setText(row.num, src.number(t, i));
    setText(row.title, t.title);
    setText(row.artist, src.artist(t));
    setText(row.time, clock(t.duration || 0));
  }

  const pool = createPool(POOL, {
    onAssign: fill,
    onHide: slot => {
      rows[slot].index = -1;
      rows[slot].el.style.visibility = 'hidden';
    },
  });

  // The focused row sits fourth from the top once the list scrolls.
  function render() {
    const first = Math.max(0, Math.min(focus - 3, tracks.length - (POOL - 2)));
    pool.show(first, Math.min(tracks.length, first + POOL));
    setTransform(track, 'translateY(' + -first * ROW_H + 'px)');
    toggleClass(play, 'focus', zone === 'buttons' && button === 0);
    toggleClass(shuffle, 'focus', zone === 'buttons' && button === 1);
    for (const row of rows) toggleClass(row.el, 'focus', zone === 'list' && row.index === focus);
  }

  async function load() {
    try {
      tracks = await src.load();
      render();
    } catch (e) {
      error('track page load failed', src.name, src.title, e);
    }
  }
  render();
  load();

  // The page listens until it is destroyed, also while hidden under another screen, so the marker is right on return.
  const off = music.onChange(markPlaying);

  const start = source => playMusic(Object.assign({}, src.play, source));

  const screen = {
    el,
    name: src.name,
    ambience,
    destroy: off,
    onKey(action) {
      if (zone === 'buttons') {
        switch (action) {
          case 'left':
          case 'right':
            button = action === 'left' ? 0 : 1;
            break;
          case 'down':
            if (tracks.length) zone = 'list';
            break;
          case 'enter':
            start(button === 1 ? { shuffle: true } : {});
            return true;
          default:
            return false;
        }
        render();
        return true;
      }
      switch (action) {
        case 'up':
          if (focus === 0) {
            zone = 'buttons';
            button = 0;
          } else focus--;
          break;
        case 'down':
          if (focus < tracks.length - 1) focus++;
          break;
        case 'left':
        case 'right':
          break;
        case 'enter':
          start({ track: tracks[focus] });
          return true;
        default:
          return false;
      }
      render();
      return true;
    },
  };
  return screen;
}
