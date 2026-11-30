// Poster / landscape tiles. A tile node is created once and re-filled as it is
// recycled; fill() only touches the DOM for fields that changed.
import { h, setAttr, setStyle, setText, show, setTransform, toggleClass } from '../util/dom.js';
import { load } from './images.js';
import { session } from '../session.js';
import { present } from '../present.js';
import { registry } from '../features/index.js';
import { materialPaths } from './icons.js';
import { music, sourceKey } from '../music/session.js';
import { isStation } from '../features/music.js';

const SVG = 'http://www.w3.org/2000/svg';

export function createTile(kind, { caption = false } = {}) {
  const size = registry.kinds[kind];
  const el = h('div', 'tile tile-' + kind);
  const frame = h('div', 'tile-frame', el);
  frame.style.width = size.w + 'px';
  frame.style.height = size.h + 'px';
  const img = h('img', 'tile-img', frame);
  const ph = h('div', 'tile-ph', frame);
  // The drawn art: one svg and path per tile, made here, so a refill changes only the path data.
  const art = h('div', 'tile-art', frame);
  const svg = art.appendChild(document.createElementNS(SVG, 'svg'));
  svg.setAttribute('viewBox', '0 -960 960 960');
  const artPath = svg.appendChild(document.createElementNS(SVG, 'path'));
  artPath.setAttribute('fill', 'currentColor');
  img.alt = '';
  // The mark of the playing album: the chip's quarter note over the cover. It exists in every tile and toggles a class.
  const note = h('div', 'tile-note', frame);
  note.textContent = '♪';
  const badge = h('div', 'tile-badge', frame);
  const bar = h('div', 'tile-bar', frame);
  const fill = h('i', '', bar);
  let cap = null;
  let sub = null;
  if (caption) {
    cap = h('div', 'tile-cap', el);
    cap.style.width = size.w + 'px';
    sub = h('div', 'tile-sub', el);
    sub.style.width = size.w + 'px';
  }
  return { el, img, ph, art, artPath, note, badge, bar, fill, cap, sub, kind, size, item: null };
}

/**
 * Shows the note mark when the tile holds the album that holds the current track. A station tile shows the pause bars
 * while its station is the session's source and the state is not `paused`, as a Play button shows Pause. Else hides it.
 */
export function markTile(tile) {
  const item = tile.item;
  const album = !!item && item.type === 'album' && item.ratingKey === music.currentAlbumKey();
  const station = !!item && isStation(item) && music.isSource('station', sourceKey(item)) && music.state() !== 'paused';
  toggleClass(tile.note, 'on', album || station);
  toggleClass(tile.note, 'pause', station);
}

export function fillTile(tile, item) {
  if (tile.item === item) return;
  tile.item = item;
  markTile(tile);
  if (!item) {
    load(tile.img, '');
    setText(tile.ph, '');
    show(tile.art, false);
    show(tile.bar, false);
    show(tile.badge, false);
    if (tile.cap) {
      setText(tile.cap, '');
      setText(tile.sub, '');
    }
    return;
  }
  const kind = tile.kind;
  const server = session.server;
  const p = present(item, kind);
  // The web layer is 1920x1080, so tile size is exactly the pixels we need.
  // An item with no image shows the art the app draws for it, when its type has some.
  const drawn = !p.art && p.look ? p.look : null;
  load(tile.img, server && !drawn ? server.image(p.art, tile.size.w, tile.size.h) : '');
  setText(tile.ph, p.title);
  show(tile.art, !!drawn);
  if (drawn) {
    setAttr(tile.artPath, 'd', materialPaths[drawn.symbol]);
    setStyle(tile.art, 'background', drawn.bg);
    setStyle(tile.art, 'color', drawn.color);
  }

  show(tile.bar, p.progress > 0.01);
  if (p.progress > 0.01) setTransform(tile.fill, 'scaleX(' + p.progress.toFixed(3) + ')');

  show(tile.badge, !!p.badge);
  setText(tile.badge, p.badge);
  toggleClass(tile.badge, 'done', p.badge === '✓');

  if (tile.cap) {
    setText(tile.cap, p.title);
    setText(tile.sub, p.subtitle);
  }
}
