// The album page (layout L3): cover, title, "Artist · year", Play and Shuffle, a pooled track list and a right column with About this album. Focus opens on track 1.
// The playlist page shares the track list: a playlist's cover, title, tracks and numbering, with focus on Play and no right column.
// Play, Shuffle and Enter on a track start the music session and open now-playing; the playing track's row has a marker.
import { h, setHtml, setText, setTransform, toggleClass } from '../util/dom.js';
import { playArrow, shuffle as shuffleIcon } from '../ui/icons.js';
import { createPool } from '../ui/pool.js';
import { createAbout } from '../ui/artist-about.js';
import { createTextPanel } from '../ui/text-panel.js';
import { createArtistList } from '../ui/artist-list.js';
import { createSimilar, rankSimilar } from '../ui/similar-albums.js';
import { useAmbience } from '../ui/backdrop.js';
import { sameName } from '../util/names.js';
import { splitCredit } from '../util/credit.js';
import { clock, isMultiDisc, trackCount, trackLabel } from '../util/format.js';
import { session } from '../session.js';
import { music } from '../music/session.js';
import { openItem, openTagLibrary, playMusic } from '../nav.js';
import { error } from '../util/log.js';

const COVER = 600;
const ROW_H = 64;
const LIST_H = 576; // nine rows
const POOL = LIST_H / ROW_H + 2;
const STRIP_TILE = 96; // album strip cover size
const STRIP_STEP = STRIP_TILE + 16;
const STRIP_W = 1728; // 96 px margin each side
const STRIP_POOL = Math.floor(STRIP_W / STRIP_STEP) + 2;
const ARTISTS = 'Artists ›'; // the button on a row with a credit
const REVIEW_CHARS = 120; // about six lines at 28 px in the 400 px column

/**
 * The About this album facts the detail has, in display order. A missing field is left out.
 * @param {any} detail
 */
function albumFacts(detail) {
  return [
    ['Critic rating', detail.rating],
    ['Label', detail.studio],
    ['Released', detail.originallyAvailableAt],
  ]
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([label, value]) => ({ label, value: String(value) }));
}

/**
 * What a track page needs from its source.
 * @typedef {object} TrackPageSource
 * @property {string} name                        Screen name.
 * @property {string} cover                       Plex image path.
 * @property {string} title
 * @property {string} meta
 * @property {() => Promise<any[]>} load          The tracks, in display order.
 * @property {() => Promise<any>} [about]           The album detail About this album shows.
 * @property {(track: any, now: any, from: import('../music/session.js').QueueSource) => boolean} isPlaying
 *   True when `now`, the playing queue item of the queue made from `from`, is this track of this page.
 * @property {(track: any, i: number) => string | number} number  The number column of the track at position `i`.
 * @property {(track: any) => string} artist      The artist column.
 * @property {{ kind: 'album' | 'playlist', item: any }} play  The source `music.play` takes.
 * @property {any} [albumArtist]                    The album artist's item, for the Go to artist list.
 * @property {boolean} [album]                      Album layout: focus opens on the first track and a right column sits beside the tracks.
 * @property {{ current: any, load: () => Promise<any[]>, parts: (album: any) => Partial<TrackPageSource> }} [strip]
 *   Album strip: the album first shown, the artist's albums, and the source parts of another album.
 */

/**
 * The artist's albums, oldest first. Albums with no date go last; equal dates keep the server's order (Chromium 56 sorts unstably).
 * @param {any[]} albums
 */
function oldestFirst(albums) {
  const when = a => a.originallyAvailableAt || (a.year ? String(a.year) : '9999');
  return albums
    .map((a, i) => ({ a, i }))
    .sort((x, y) => (when(x.a) < when(y.a) ? -1 : when(x.a) > when(y.a) ? 1 : x.i - y.i))
    .map(x => x.a);
}

/**
 * What changes with the album shown: the page header, the tracks and the play source.
 * @param {any} album
 * @returns {Pick<TrackPageSource, 'cover' | 'title' | 'meta' | 'load' | 'about' | 'isPlaying' | 'number' | 'artist' | 'play' | 'albumArtist'>}
 */
function albumParts(album) {
  let multiDisc = false;
  return {
    cover: album.thumb,
    title: album.title,
    meta: [album.parentTitle, album.year].filter(Boolean).join(' · '),
    async load() {
      const tracks = await session.server.children(album.ratingKey);
      multiDisc = isMultiDisc(tracks);
      return tracks;
    },
    about: () => session.server.metadata(album.ratingKey),
    // The playing track is on this album and has this track's ratingKey.
    isPlaying: (t, now) => now.ratingKey === t.ratingKey && now.parentRatingKey === album.ratingKey,
    number: t => trackLabel(t, multiDisc),
    artist: t => (t.originalTitle && !sameName(t.originalTitle, t.grandparentTitle || '') ? t.originalTitle : ''),
    play: { kind: 'album', item: album },
    // The album artist, as the item that opens its artist page.
    albumArtist: { type: 'artist', ratingKey: album.parentRatingKey, title: album.parentTitle, thumb: album.parentThumb },
  };
}

/** The album page. */
export function AlbumScreen(album) {
  return TrackPage({
    name: 'album',
    ...albumParts(album),
    album: true,
    strip: {
      current: album,
      parts: albumParts,
      load: async () => (album.parentRatingKey ? oldestFirst(await session.server.children(album.parentRatingKey)) : []),
    },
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
  const title = h('h1', 'album-title', info);
  const meta = h('div', 'album-meta', info);
  title.textContent = src.title;
  meta.textContent = src.meta;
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

  // The album strip: pooled tiles on a track that moves by transform.
  /** @type {any[]} */
  let albums = [];
  /** @type {{ el: any, index: number, img: any }[]} */
  const stripTiles = [];
  let stripTrack = null;
  if (src.strip) {
    const strip = h('div', 'album-strip', el);
    stripTrack = h('div', 'strip-track', strip);
    for (let i = 0; i < STRIP_POOL; i++) {
      const tile = h('div', 'strip-tile', stripTrack);
      tile.setAttribute('role', 'img');
      tile.style.visibility = 'hidden';
      stripTiles.push({ el: tile, index: -1, img: h('img', 'strip-cover', tile) });
    }
  }
  const stripPool = createPool(STRIP_POOL, {
    onAssign(slot, i) {
      const t = stripTiles[slot];
      t.el.setAttribute('aria-label', albums[i].title);
      t.img.src = session.server.image(albums[i].thumb, STRIP_TILE, STRIP_TILE);
      t.index = i;
      t.el.style.visibility = '';
      setTransform(t.el, 'translateX(' + i * STRIP_STEP + 'px)');
    },
    onHide: slot => {
      stripTiles[slot].index = -1;
      stripTiles[slot].el.style.visibility = 'hidden';
    },
  });

  const list = h('div', 'track-list', info);
  list.style.height = LIST_H + 'px';
  const side = src.album ? h('div', 'album-side', el) : null; // About this album; ticket 11 adds Similar albums
  const panel = src.album ? createTextPanel(el) : null;
  const artistList = src.album ? createArtistList(el, artist => openItem(artist)) : null;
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
      artists: src.album ? h('span', 'track-artists', row) : null,
    });
    row.style.visibility = 'hidden';
  }

  /** @type {any[]} */
  let tracks = [];
  let zone = src.album ? 'list' : 'buttons'; // 'strip', 'buttons', 'list' or 'side' (the right column)
  let sidePart = 'about'; // the block of the right column with focus: 'about' or 'similar'
  let stripIndex = -1; // the strip tile of the album shown
  let button = 0; // 0 Play, 1 Shuffle
  let focus = 0; // focused track
  let onArtists = false; // focus is on the Artists › button of the focused track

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
    const credit = src.artist(t);
    setText(row.artist, credit);
    setText(row.time, clock(t.duration || 0));
    if (row.artists) setText(row.artists, credit ? ARTISTS : '');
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
    const stripFirst = Math.max(0, Math.min(stripIndex - 3, albums.length - Math.floor(STRIP_W / STRIP_STEP)));
    if (stripTrack) {
      stripPool.show(stripFirst, Math.min(albums.length, stripFirst + STRIP_POOL));
      setTransform(stripTrack, 'translateX(' + -stripFirst * STRIP_STEP + 'px)');
    }
    const first = Math.max(0, Math.min(focus - 3, tracks.length - (POOL - 2)));
    pool.show(first, Math.min(tracks.length, first + POOL));
    setTransform(track, 'translateY(' + -first * ROW_H + 'px)');
    for (const t of stripTiles) toggleClass(t.el, 'focus', zone === 'strip' && t.index === stripIndex);
    toggleClass(play, 'focus', zone === 'buttons' && button === 0);
    toggleClass(shuffle, 'focus', zone === 'buttons' && button === 1);
    for (const row of rows) {
      toggleClass(row.el, 'focus', zone === 'list' && row.index === focus);
      if (row.artists) toggleClass(row.artists, 'focus', zone === 'list' && onArtists && row.index === focus);
    }
    if (about) about.setFocus(zone === 'side' && sidePart === 'about');
    if (similar) similar.setFocus(zone === 'side' && sidePart === 'similar');
  }

  async function loadStrip() {
    try {
      albums = await src.strip.load();
      stripIndex = albums.findIndex(a => a.ratingKey === src.strip.current.ratingKey);
      render();
    } catch (e) {
      error('album strip load failed', src.title, e);
    }
  }

  // Each load takes a number; an answer for an album no longer shown is dropped.
  let generation = 0;
  async function load() {
    const mine = ++generation;
    try {
      const answer = await src.load();
      if (mine !== generation) return;
      tracks = answer;
      render();
    } catch (e) {
      if (mine === generation) error('track page load failed', src.name, src.title, e);
    }
  }

  // A strip move replaces the album in place: same screen, new header, tracks and About.
  function showAlbum(next) {
    Object.assign(src, src.strip.parts(next));
    cover.src = session.server.image(src.cover, COVER, COVER);
    setText(title, src.title);
    setText(meta, src.meta);
    tracks = [];
    focus = 0;
    onArtists = false;
    load();
    loadAbout();
  }
  // A chip opens the Albums library of the album's section with that style or mood.
  const openChip = (detail, key, tag) =>
    openTagLibrary({ key: detail.librarySectionID, title: detail.librarySectionTitle }, 9, {
      id: key.toLowerCase(),
      key: tag.id,
      title: tag.tag,
    });

  // About this album for the album shown: built when its detail lands, absent for an unmatched album.
  let about = null;
  let aboutGeneration = 0;
  function clearAbout() {
    if (about) side.removeChild(about.el);
    about = null;
    if (zone === 'side') zone = 'list';
  }
  // Similar albums by other artists, ranked by the styles of the album shown: hidden when it has none.
  let similar = null;
  function clearSimilar() {
    if (similar) side.removeChild(similar.el);
    similar = null;
  }
  async function loadSimilar(detail, mine) {
    const styles = detail.Style || [];
    if (!styles.length) return;
    try {
      const lists = await Promise.all(styles.map(s => session.server.albumsWithStyle(detail.librarySectionID, s.id)));
      if (mine !== aboutGeneration) return;
      const albums = rankSimilar(lists, detail.parentRatingKey);
      if (albums.length) similar = createSimilar(side, albums, session.server, openItem);
    } catch (e) {
      error('similar albums failed', src.title, e);
    }
  }
  async function loadAbout() {
    const mine = ++aboutGeneration;
    clearAbout();
    clearSimilar();
    let detail;
    try {
      detail = await src.about();
      if (mine !== aboutGeneration) return;
      if (detail.librarySectionID) sectionId = detail.librarySectionID;
      if (!(detail.guid || '').startsWith('local://')) {
        about = createAbout(side, detail, panel, (key, tag) => openChip(detail, key, tag), {
          facts: albumFacts(detail),
          chars: REVIEW_CHARS,
          className: 'album-about',
          leftExits: true,
        });
        about.show(true);
      }
    } catch (e) {
      error('album about failed', src.title, e);
      return;
    }
    await loadSimilar(detail, mine);
  }
  // The Go to artist list: the album artist, then the credit as one library artist or split into names.
  let sectionId = src.strip ? src.strip.current.librarySectionID : undefined; // the detail's section replaces it when About loads
  async function openArtistList(credit) {
    if (!sectionId) {
      const artist = await session.server.artist(src.albumArtist.ratingKey).catch(() => null);
      sectionId = artist ? artist.librarySectionID : undefined;
    }
    const find = name => session.server.artistByName(sectionId, name).catch(() => null);
    const whole = await find(credit);
    const names = whole ? [credit] : splitCredit(credit);
    const found = whole ? [whole] : await Promise.all(names.map(find));
    const list = [{ name: src.albumArtist.title, artist: src.albumArtist }];
    names.forEach((name, i) => list.push({ name, artist: found[i] }));
    artistList.open(list.filter((e, i) => list.findIndex(o => sameName(o.name, e.name)) === i));
  }
  render();
  load();
  if (src.album) loadAbout();
  if (src.strip) loadStrip();

  // The page listens until it is destroyed, also while hidden under another screen, so the marker is right on return.
  const off = music.onChange(markPlaying);

  const start = source => playMusic(Object.assign({}, src.play, source));

  const screen = {
    el,
    name: src.name,
    ambience,
    destroy: off,
    onKey(action) {
      if (panel && panel.isOpen) return panel.onKey(action);
      if (artistList && artistList.isOpen) return artistList.onKey(action);
      if (zone === 'side') {
        if (sidePart === 'about') {
          if (action === 'down' && similar && about.atEnd()) {
            sidePart = 'similar';
            render();
            return true;
          }
          if (about.onKey(action)) return true;
        } else {
          if (similar.onKey(action)) return true;
          if (action === 'up' && about) {
            sidePart = 'about';
            about.setFocus(true, true);
            render();
            return true;
          }
        }
        if (action === 'left') {
          zone = 'list';
          render();
        }
        return action === 'left' || action === 'up';
      }
      if (zone === 'strip') {
        if (action === 'left' || action === 'right') {
          const next = stripIndex + (action === 'left' ? -1 : 1);
          if (next >= 0 && next < albums.length) {
            stripIndex = next;
            showAlbum(albums[next]);
          }
        } else if (action === 'down') {
          zone = 'buttons';
          button = 0;
        } else return false;
        render();
        return true;
      }
      if (zone === 'buttons') {
        switch (action) {
          case 'up':
            if (stripIndex < 0) return false;
            zone = 'strip';
            break;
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
      if (action !== 'right' && action !== 'enter') onArtists = false;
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
          break;
        case 'right':
          if (src.album && !onArtists && src.artist(tracks[focus])) onArtists = true;
          else if (about || similar) {
            onArtists = false;
            zone = 'side';
            sidePart = about ? 'about' : 'similar';
          }
          break;
        case 'enter':
          if (onArtists) openArtistList(src.artist(tracks[focus]));
          else start({ track: tracks[focus] });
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
