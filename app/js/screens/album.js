// The album page (layout L3): cover, title, "Artist · year", Play and Shuffle, an album strip above them, a pooled track list and a right column
// with About this album. Similar albums is a full-width grid below the screen, in the same page element. Focus opens on track 1. The strip replaces the album shown in place.
// Play, Shuffle and Enter on a track start the music session and keep the page on top; the playing track's row has a marker.
// The Play button shows Pause while this album is the music source and the state is not paused.
// Down from the last track or the bottom of the right column enters Similar albums and scrolls the page up; Up returns; Back goes to Play.
// The Artists › button of a track with a credit opens the Go to artist list.
import { createAlbumSide } from '../ui/album-side.js';
import { createAlbumStrip } from '../ui/album-strip.js';
import { createArtistList } from '../ui/artist-list.js';
import { createPart } from '../ui/part.js';
import { createSimilarGrid, rankSimilar } from '../ui/similar-albums.js';
import { createHead } from '../ui/track-head.js';
import { createTrackList } from '../ui/track-list.js';
import { createTextPanel } from '../ui/text-panel.js';
import { useAmbience } from '../ui/backdrop.js';
import { h, setTransform, toggleClass } from '../util/dom.js';
import { sameName } from '../util/names.js';
import { splitCredit } from '../util/credit.js';
import { isMultiDisc, trackLabel } from '../util/format.js';
import { session } from '../session.js';
import { oldestFirst } from '../music/release-order.js';
import { music } from '../music/session.js';
import { openDetailTag, openItem, playMusic } from '../nav.js';
import { error } from '../util/log.js';

const PAGE_H = 1080; // the page scrolls this far up to show Similar albums, which starts one screen below the top

// The playlist page lives in its own module; nav and tests import it from here too.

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
 * What changes with the album shown: the page header, the tracks and the play source.
 * @param {any} album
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
    detail: () => session.server.metadata(album.ratingKey),
    // The playing track is on this album and has this track's ratingKey.
    isPlaying: (t, now) => now.ratingKey === t.ratingKey && now.parentRatingKey === album.ratingKey,
    number: t => trackLabel(t, multiDisc),
    credit: t => (t.originalTitle && !sameName(t.originalTitle, t.grandparentTitle || '') ? t.originalTitle : ''),
    play: { kind: 'album', item: album },
    // The album artist, as the item that opens its artist page.
    albumArtist: { type: 'artist', ratingKey: album.parentRatingKey, title: album.parentTitle, thumb: album.parentThumb },
  };
}

/**
 * The album page.
 * @param {any} album
 * @param {{ timers?: import('../util/timers.js').Timers }} [deps]
 */
export function AlbumScreen(album, { timers } = {}) {
  const el = h('div', 'screen album album-l3');
  // The page holds everything that scrolls with the Similar albums grid; the overlays stay on the screen.
  const page = h('div', 'album-page', el);
  const ambience = useAmbience();
  let parts = albumParts(album);
  const head = createHead(page, session.server);
  head.set(parts);
  const strip = createAlbumStrip(page, session.server);
  const panel = createTextPanel(el);
  const artistList = createArtistList(el, artist => openItem(artist));
  const side = createAlbumSide(page, {
    panel,
    onTag: (key, tag) => openDetailTag(currentDetail, 9, key, tag),
    timers,
  });
  const similar = createSimilarGrid(openItem);
  const similarPart = createPart(similar.el, page, 'similar-loader', timers);
  /** Puts Similar albums in the page, or takes it out. */
  const placeSimilar = on => {
    if (on && similar.el.parentNode !== page) page.appendChild(similar.el);
    if (!on && similar.el.parentNode === page) page.removeChild(similar.el);
  };
  const showSimilar = albums => {
    hasSimilar = albums.length > 0;
    if (albums.length) similar.set(albums);
    placeSimilar(albums.length > 0);
    similarPart.done();
  };
  const list = createTrackList(head.info, {
    number: t => parts.number(t),
    credit: t => parts.credit(t),
    isPlaying: t => {
      const now = music.current();
      const from = music.source();
      return !!now && !!from && parts.isPlaying(t, now);
    },
    withButtons: true,
  });

  let zone = 'list'; // 'strip', 'buttons', 'list', 'side' (the right column) or 'similar' (the grid below the page)
  let before = 'list'; // the zone Similar albums was entered from: 'list' or 'side'
  let toEnd = false; // the right column takes focus on its last row, as Up from Similar albums returns there
  let hasSimilar = false;
  let button = 0; // 0 Play, 1 Shuffle
  let currentDetail = null; // the detail of the album shown, for the chips

  function render() {
    head.setFocus(zone === 'buttons' ? button : -1);
    strip.setFocus(zone === 'strip');
    list.setActive(zone === 'list');
    side.setFocus(zone === 'side', toEnd);
    toggleClass(el, 'in-similar', zone === 'similar');
    setTransform(page, 'translateY(' + (zone === 'similar' ? -PAGE_H : 0) + 'px)');
  }

  /** Down from the last track or the bottom of the right column. */
  function enterSimilar(from) {
    before = from;
    zone = 'similar';
    similar.grid.focusIndex(0);
    render();
    return true;
  }

  async function loadStrip() {
    try {
      const siblings = album.parentRatingKey ? oldestFirst(await session.server.children(album.parentRatingKey)) : [];
      strip.set(siblings, album.ratingKey);
      render();
    } catch (e) {
      error('album strip load failed', parts.title, e);
    }
  }

  // Each album shown takes a number; an answer for an album no longer shown is dropped.
  let generation = 0;
  /** Loads the tracks and the right column of the album in `parts`. */
  function loadAlbum() {
    const mine = ++generation;
    load(mine);
    loadSide(mine);
  }
  async function load(mine) {
    try {
      const answer = await parts.load();
      if (mine !== generation) return;
      list.setTracks(answer);
      render();
    } catch (e) {
      if (mine === generation) error('album tracks load failed', parts.title, e);
    }
  }

  // The right column of the album shown.
  async function loadSide(mine) {
    side.start();
    placeSimilar(false);
    hasSimilar = false;
    similarPart.start();
    if (zone === 'side') zone = 'list';
    let detail;
    try {
      detail = await parts.detail();
      if (!detail) throw new Error('the server has no such album');
    } catch (e) {
      error('album about failed', parts.title, e);
      if (mine === generation) {
        side.showAbout(null);
        showSimilar([]);
      }
      return;
    }
    if (mine !== generation) return;
    currentDetail = detail;
    if (detail.librarySectionID) sectionId = detail.librarySectionID;
    // A local:// album has no match on the server, so no About.
    side.showAbout((detail.guid || '').startsWith('local://') ? null : detail, albumFacts(detail));
    const found = await similarOf(detail, mine);
    if (mine !== generation) return;
    showSimilar(found);
    render();
  }

  // Similar albums by other artists, ranked by the styles of the album shown. None when it has no styles or the answers fail.
  async function similarOf(detail, mine) {
    const styles = detail.Style || [];
    if (!styles.length) return [];
    try {
      const lists = await Promise.all(styles.map(s => session.server.albumsWithStyle(detail.librarySectionID, s.id)));
      return rankSimilar(lists, detail.parentRatingKey);
    } catch (e) {
      if (mine === generation) error('similar albums failed', parts.title, e);
      return [];
    }
  }

  // A strip move replaces the album in place: same screen, new header, tracks and right column.
  function showAlbum(next) {
    parts = albumParts(next);
    head.set(parts);
    showPlayState();
    list.setTracks([]);
    loadAlbum();
  }

  // The Go to artist list: the album artist, then the credit as one library artist or split into names.
  // A strip move during the lookups drops the list, as it drops the other answers for an album no longer shown.
  let sectionId = album.librarySectionID; // the detail's section replaces it when the right column loads
  async function openArtistList(credit) {
    const mine = generation;
    if (!sectionId) {
      const artist = await session.server.artist(parts.albumArtist.ratingKey).catch(() => null);
      sectionId = artist ? artist.librarySectionID : undefined;
    }
    const find = name => session.server.artistByName(sectionId, name).catch(() => null);
    const whole = await find(credit);
    const names = whole ? [credit] : splitCredit(credit);
    const found = whole ? [whole] : await Promise.all(names.map(find));
    if (mine !== generation) return;
    const entries = [{ name: parts.albumArtist.title, artist: parts.albumArtist }];
    names.forEach((name, i) => entries.push({ name, artist: found[i] }));
    artistList.open(entries.filter((e, i) => entries.findIndex(o => sameName(o.name, e.name)) === i));
  }

  render();
  loadAlbum();
  loadStrip();

  // The page listens until it is destroyed, also while hidden under another screen, so the marker is right on return.
  const off = music.onChange(() => {
    list.markPlaying();
    showPlayState();
  });

  const start = source => playMusic(Object.assign({}, parts.play, source));

  // The Play button shows Pause while this album is the music source and not paused.
  function showPlayState() {
    head.setPlaying(music.isSource('album', parts.play.item.ratingKey) && music.state() !== 'paused');
  }
  showPlayState();

  // A press on Play: for the album that plays it cancels the wait, pauses or resumes; for another source it starts the album.
  function pressPlay() {
    if (!music.isSource('album', parts.play.item.ratingKey)) return start({});
    const state = music.state();
    if (state === 'loading') music.stop();
    else if (state === 'paused') music.resume();
    else music.pause();
  }

  return {
    el,
    name: 'album',
    ambience,
    destroy: off,
    onKey(action) {
      if (panel.isOpen) return panel.onKey(action);
      if (artistList.isOpen) return artistList.onKey(action);
      if (zone === 'side') {
        if (side.onKey(action)) return true;
        if (action === 'down' && hasSimilar) return enterSimilar('side');
        if (action === 'left') {
          zone = 'list';
          render();
        }
        return action === 'left' || action === 'up';
      }
      if (zone === 'similar') {
        switch (action) {
          case 'up':
            if (similar.grid.row > 0) similar.grid.move(0, -1);
            else {
              zone = before;
              toEnd = true;
            }
            break;
          case 'down':
            similar.grid.move(0, 1);
            break;
          case 'left':
            similar.grid.move(-1, 0);
            break;
          case 'right':
            similar.grid.move(1, 0);
            break;
          case 'enter':
            similar.grid.select();
            return true;
          case 'back':
            zone = 'buttons';
            button = 0;
            break;
          default:
            return false;
        }
        render();
        toEnd = false;
        return true;
      }
      if (zone === 'strip') {
        if (action === 'left' || action === 'right') {
          const next = strip.step(action === 'left' ? -1 : 1);
          if (next) showAlbum(next);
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
            if (!strip.hasCurrent) return false;
            zone = 'strip';
            break;
          case 'left':
          case 'right':
            button = action === 'left' ? 0 : 1;
            break;
          case 'down':
            if (list.count) zone = 'list';
            break;
          case 'enter':
            if (button === 1) start({ shuffle: true });
            else pressPlay();
            return true;
          default:
            return false;
        }
        render();
        return true;
      }
      if (action !== 'right' && action !== 'enter') list.fromButton();
      switch (action) {
        case 'up':
          if (!list.up()) {
            zone = 'buttons';
            button = 0;
          }
          break;
        case 'down':
          if (!list.down() && hasSimilar) return enterSimilar('list');
          break;
        case 'left':
          break;
        case 'right':
          if (!list.toButton() && side.hasContent) {
            list.fromButton(); // Left from the column returns to the track row
            zone = 'side';
          }
          break;
        case 'enter':
          if (list.onButton) openArtistList(parts.credit(list.current));
          else start({ track: list.current });
          return true;
        default:
          return false;
      }
      render();
      return true;
    },
  };
}
