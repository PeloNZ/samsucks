// Now-playing (layout A): the cover, what plays, the buttons and the Up next list. Reads and drives the music session.
import { h, setHtml, setText, setTransform, toggleClass } from '../util/dom.js';
import { createPool } from '../ui/pool.js';
import { clock, isMultiDisc, trackLabel } from '../util/format.js';
import { next, pauseBars, playArrow, previous, repeat as repeatIcon, repeatOne, shuffle } from '../ui/icons.js';
import { currentColors, useAmbience } from '../ui/backdrop.js';
import * as router from '../router.js';
import { session } from '../session.js';
import { music } from '../music/session.js';
import { error } from '../util/log.js';

const COVER = 600;
// The buttons in order. Star shows its glyphs; Shuffle and Repeat are toggles, dim when off.
const BUTTONS = [
  { label: 'Previous', icon: previous },
  { label: 'Pause', icon: pauseBars },
  { label: 'Next', icon: next },
  { label: 'Shuffle', icon: shuffle, toggle: true },
  { label: 'Repeat', icon: repeatIcon, toggle: true },
  { label: 'Star', icon: '' },
];
const STAR = 5; // index of the Star button
const REPEAT_LABELS = { off: 'Repeat', all: 'Repeat all', one: 'Repeat one' };
const ROW_H = 60;
const VISIBLE = 5; // Up next rows in view
const LIST_H = VISIBLE * ROW_H;
const POOL = VISIBLE + 2;

export function NowPlayingScreen() {
  const el = h('div', 'screen nowplaying');
  const ambience = useAmbience(currentColors());
  const cover = h('img', 'np-cover', el);
  const info = h('div', 'np-info', el);
  const fromEl = h('div', 'np-from', info);
  const title = h('h1', 'np-title', info);
  const meta = h('div', 'np-meta', info);
  const bar = h('div', 'np-bar', info);
  const fill = h('div', 'np-bar-fill', bar);
  const times = h('div', 'np-times', info);
  const elapsed = h('span', 'np-elapsed', times);
  const total = h('span', 'np-total', times);
  const buttons = h('div', 'np-buttons', info);
  const buttonEls = BUTTONS.map(({ label, icon, toggle }) => {
    const b = h('div', 'btn np-button' + (icon ? ' btn-icon' : '') + (toggle ? ' np-toggle' : ''), buttons);
    b.setAttribute('role', 'button');
    b.setAttribute('aria-label', label);
    if (icon) setHtml(b, icon);
    else b.textContent = label;
    return b;
  });
  const note = h('div', 'np-note', info); // a message about the last action, such as a refused rating

  h('div', 'np-up', info).textContent = 'Up next';
  const list = h('div', 'np-list', info);
  list.style.height = LIST_H + 'px';
  const track = h('div', 'np-rows', list);
  const rowEls = [];
  for (let i = 0; i < POOL; i++) {
    const row = h('div', 'np-row', track);
    rowEls.push({
      el: row,
      num: h('span', 'np-row-num', row),
      title: h('span', 'np-row-title', row),
      artist: h('span', 'np-row-artist', row),
      time: h('span', 'np-row-time', row),
    });
    row.style.visibility = 'hidden';
  }
  const scroll = h('div', 'np-scroll', list);
  const thumb = h('div', 'np-scroll-thumb', scroll);

  let queue = [];
  let queueKind = ''; // what the queue was made from
  let multiDisc = false; // the album of an album queue has more than one disc
  let zone = 'buttons'; // 'buttons' or 'list'
  let focus = 0; // focused Up next row
  let shownLength = -1;

  const pool = createPool(POOL, {
    onAssign: (slot, i) => {
      const row = rowEls[slot];
      const it = queue[i];
      row.el.style.visibility = '';
      setTransform(row.el, 'translateY(' + i * ROW_H + 'px)');
      setText(row.num, queueKind === 'album' ? trackLabel(it, multiDisc) : i + 1);
      setText(row.title, it.title);
      setText(row.artist, it.grandparentTitle);
      setText(row.time, clock(it.duration));
    },
    onHide: slot => {
      rowEls[slot].el.style.visibility = 'hidden';
    },
  });

  // The focused row sits third from the top once the list scrolls.
  function renderList(changedQueue) {
    queue = music.upNext();
    const from = music.source();
    queueKind = from ? from.kind : '';
    if (!queue.length) zone = 'buttons';
    focus = Math.max(0, Math.min(focus, queue.length - 1));
    const first = zone === 'list' ? Math.max(0, Math.min(focus - 2, queue.length - VISIBLE)) : 0;
    if (changedQueue) pool.invalidate();
    pool.show(first, Math.min(queue.length, first + POOL));
    setTransform(track, 'translateY(' + -first * ROW_H + 'px)');
    toggleClass(scroll, 'on', queue.length > VISIBLE);
    if (queue.length !== shownLength) {
      shownLength = queue.length;
      thumb.style.height = Math.min(1, VISIBLE / Math.max(1, queue.length)) * LIST_H + 'px';
    }
    setTransform(thumb, 'translateY(' + (first / Math.max(1, queue.length)) * LIST_H + 'px)');
    rowEls.forEach((row, slot) => toggleClass(row.el, 'focus', zone === 'list' && row.el.style.visibility === '' && slot === focus % POOL));
  }

  // A queue item has no colours, so the current track's album gives them. With none the backdrop stays as it is.
  let colorsFor = '';
  let colors = null;
  function followAlbumColors(item) {
    const key = item.parentRatingKey;
    if (!key || key === colorsFor) return;
    colorsFor = key;
    session.server.metadata(key).then(
      album => {
        if (colorsFor !== key || !album || !album.UltraBlurColors) return;
        colors = album.UltraBlurColors;
        if (router.top() === screen) ambience.set(colors); // under another screen it shows on return
      },
      () => {},
    );
  }

  // One request per album decides the disc labels. Until it answers, and when it fails, rows show the plain track number.
  let discsFor = '';
  function followAlbumDiscs(item) {
    const from = music.source();
    const key = item.parentRatingKey;
    if (!from || from.kind !== 'album' || !key || key === discsFor) return;
    discsFor = key;
    multiDisc = false;
    session.server.children(key).then(
      tracks => {
        if (discsFor !== key) return;
        multiDisc = isMultiDisc(tracks);
        if (multiDisc) renderList(true);
      },
      e => error('album tracks failed', key, e),
    );
  }

  let button = 1; // 0 Previous, 1 Play/Pause, 2 Next, 3 Shuffle, 4 Repeat, 5 Star

  // The next shown button in direction `dir`; at either end focus stays.
  function step(from, dir) {
    for (let b = from + dir; b >= 0 && b < BUTTONS.length; b += dir) {
      if (!buttonEls[b].classList.contains('hidden')) return b;
    }
    return from;
  }
  let draft = 0; // stars chosen while rating (1 to 5); 0 when not rating
  let draftFor = 0; // the playQueueItemID of the track the draft rates
  let noteFor = 0; // the playQueueItemID of the track the note is about
  let coverPath = '';

  // The seek bar fills by scale, so the clock moves no layout.
  function tick() {
    const ms = music.time();
    const length = music.duration();
    setText(elapsed, clock(ms));
    setText(total, clock(length));
    setTransform(fill, 'scaleX(' + (length ? Math.min(1, ms / length) : 0) + ')');
  }

  function render(changedQueue) {
    const item = music.current();
    if (!item) return;
    followAlbumColors(item);
    followAlbumDiscs(item);
    const from = music.source();
    const path = item.parentThumb || item.thumb || (from && from.item.thumb);
    if (path && path !== coverPath) {
      coverPath = path;
      cover.src = session.server.image(path, COVER, COVER);
    }
    // A queue of one track from Search plays from nothing but itself.
    setText(fromEl, from && from.kind !== 'track' && from.item.title ? 'Playing from ' + from.item.title : '');
    setText(title, item.title);
    const albumTitle = item.parentTitle && item.parentTitle + (item.parentYear ? ' (' + item.parentYear + ')' : '');
    setText(meta, [item.grandparentTitle, albumTitle].filter(Boolean).join(' · '));
    const label = music.state() === 'paused' ? 'Play' : 'Pause';
    buttonEls[1].setAttribute('aria-label', label);
    setHtml(buttonEls[1], label === 'Play' ? playArrow : pauseBars);
    // A station has no order to shuffle and no end to repeat.
    const station = music.continuous();
    toggleClass(buttonEls[3], 'hidden', station);
    toggleClass(buttonEls[4], 'hidden', station);
    if (station && (button === 3 || button === 4)) button = 2;
    const shuffled = music.shuffled();
    buttonEls[3].setAttribute('aria-pressed', String(shuffled));
    toggleClass(buttonEls[3], 'on', shuffled);
    const repeat = music.repeat();
    buttonEls[4].setAttribute('aria-label', REPEAT_LABELS[repeat]);
    setHtml(buttonEls[4], repeat === 'one' ? repeatOne : repeatIcon);
    toggleClass(buttonEls[4], 'on', repeat !== 'off');
    if (draft && draftFor !== item.playQueueItemID) draft = 0; // a draft rates only the track it began on
    const stars = draft || music.stars();
    setText(buttonEls[STAR], '★★★★★'.slice(0, stars) + '☆☆☆☆☆'.slice(stars));
    buttonEls[STAR].setAttribute('aria-label', stars ? 'Rating: ' + stars + ' of 5 stars' : 'Rating: not rated');
    toggleClass(buttonEls[STAR], 'rating', draft > 0);
    const notice = music.notice(); // a track that could not play; it stays until a track plays to its end
    if (notice) setText(note, notice);
    else if (noteFor !== item.playQueueItemID) setText(note, ''); // a note is about the track it was shown for
    tick();
    renderList(changedQueue); // it may move focus back to the buttons
    buttonEls.forEach((b, i) => toggleClass(b, 'focus', zone === 'buttons' && i === button));
  }
  render(true);

  let timer = 0;
  const stopClock = () => {
    clearInterval(timer);
    timer = 0;
  };

  const off = music.onChange(() => {
    if (music.current()) render(true);
    else if (router.top() === screen) router.back(); // playback stopped
  });

  const screen = {
    el,
    name: 'nowplaying',
    ambience,
    onShow() {
      if (colors) ambience.set(colors);
      stopClock();
      timer = setInterval(tick, 500);
      tick();
    },
    onHide() {
      stopClock();
      draft = 0; // a draft does not wait under another screen
    },
    destroy() {
      stopClock();
      off();
    },
    onKey(action) {
      if (zone === 'list') {
        switch (action) {
          case 'up':
            if (focus === 0) zone = 'buttons';
            else focus--;
            break;
          case 'down':
            focus = Math.min(queue.length - 1, focus + 1);
            break;
          case 'left':
          case 'right':
            break;
          case 'enter':
            zone = 'buttons';
            music.jump(queue[focus].playQueueItemID);
            return true;
          default:
            return false;
        }
        render(false);
        return true;
      }
      if (draft) {
        switch (action) {
          case 'left':
            draft = Math.max(1, draft - 1);
            break;
          case 'right':
            draft = Math.min(5, draft + 1);
            break;
          case 'enter': {
            const stars = draft;
            const itemId = draftFor;
            draft = 0;
            music.rate(stars).catch(e => {
              error('music rating failed', e);
              const now = music.current();
              if (!now || now.playQueueItemID !== itemId) return; // the track changed: the note would be about another
              noteFor = itemId;
              setText(note, "Couldn't save the rating");
            });
            break;
          }
          case 'back':
            draft = 0;
            break;
          case 'up':
          case 'down':
            break;
          default:
            return false;
        }
        render(false);
        return true;
      }
      switch (action) {
        case 'left':
          button = step(button, -1);
          break;
        case 'right':
          button = step(button, 1);
          break;
        case 'up':
          break;
        case 'down':
          if (queue.length) {
            zone = 'list';
            focus = 0;
          }
          break;
        case 'enter':
          if (button === 0) music.previous();
          else if (button === 1) {
            const state = music.state();
            if (state === 'paused') music.resume();
            else if (state === 'loading') music.stop();
            else music.pause();
          } else if (button === 2) music.next();
          else if (button === 3) music.toggleShuffle().catch(e => error('music shuffle failed', e));
          else if (button === 4) music.cycleRepeat();
          else {
            draft = Math.max(1, music.stars());
            draftFor = music.current().playQueueItemID;
            setText(note, '');
            render(false);
          }
          return true;
        default:
          return false;
      }
      render(false);
      return true;
    },
  };
  return screen;
}
