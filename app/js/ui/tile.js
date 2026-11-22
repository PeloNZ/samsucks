// Poster / landscape tiles. A tile node is created once and re-filled as it is
// recycled; fill() only touches the DOM for fields that changed.
import { h, setText, show, setTransform, toggleClass } from '../util/dom.js';
import { load } from './images.js';
import { session } from '../session.js';
import { present } from '../present.js';

export const KINDS = {
  poster: { w: 220, h: 330 },
  wide: { w: 400, h: 225 },
  grid: { w: 216, h: 324 },
  episode: { w: 384, h: 216 },
};

export function createTile(kind, { caption = false } = {}) {
  const size = KINDS[kind];
  const el = h('div', 'tile tile-' + kind);
  const frame = h('div', 'tile-frame', el);
  frame.style.width = size.w + 'px';
  frame.style.height = size.h + 'px';
  const img = h('img', 'tile-img', frame);
  const ph = h('div', 'tile-ph', frame);
  img.alt = '';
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
  return { el, img, ph, badge, bar, fill, cap, sub, kind, size, item: null };
}

export function fillTile(tile, item) {
  if (tile.item === item) return;
  tile.item = item;
  if (!item) {
    load(tile.img, '');
    setText(tile.ph, '');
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
  load(tile.img, server ? server.image(p.art, tile.size.w, tile.size.h) : '');
  setText(tile.ph, p.title);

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
