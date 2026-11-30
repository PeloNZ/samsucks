// Horizontal, virtualized row. Focus is anchored at the left edge: the track
// slides under a stationary focus ring, so every move is one compositor-only
// transform and the ring never repaints.
import { h, setText, setTransform, toggleClass } from '../util/dom.js';
import { createPool } from './pool.js';
import { createTile, fillTile, markTile } from './tile.js';
import { registry } from '../features/index.js';

const GAP = 28;
const LEFT = 96;
const BEHIND = 2; // tiles kept to the left of focus (one is peeking on screen)

/**
 * @typedef {object} RowOptions
 * @property {string} [title]
 * @property {string} [kind]
 * @property {any[]} [items]
 * @property {boolean} [caption]
 * @property {string} [hubId] Home's hub identifier.
 * @property {(item: any, index: number) => void} [onFocus]
 * @property {(item: any, row: Row) => void} [onSelect]
 */

export class Row {
  /** @param {RowOptions} options */
  constructor({ title, kind = 'poster', items = [], caption = false, hubId, onFocus, onSelect }) {
    this.kind = kind;
    this.size = registry.kinds[kind];
    this.step = this.size.w + GAP;
    this.items = items;
    this.index = 0;
    this.active = false;
    this.onFocus = onFocus;
    this.onSelect = onSelect;
    /** @type {string | undefined} */
    this.hubId = hubId;
    /** @type {number | undefined} Set by Search to the row's vertical offset. */
    this.y = undefined;

    this.el = h('section', 'row');
    this.titleEl = h('h2', 'row-title', this.el);
    setText(this.titleEl, title || '');
    const clip = h('div', 'row-clip', this.el);
    this.track = h('div', 'row-track', clip);
    this.track.style.left = LEFT + 'px';
    this.ring = h('div', 'ring', clip);
    this.ring.style.left = LEFT - 8 + 'px';
    this.ring.style.width = this.size.w + 16 + 'px';
    this.ring.style.height = this.size.h + 16 + 'px';

    this.captionH = caption ? 70 : 0;
    clip.style.height = this.size.h + this.captionH + 24 + 'px';
    this.height = (title ? 64 : 0) + this.size.h + this.captionH + 24;

    const visible = Math.ceil((1920 - LEFT) / this.step);
    this.poolSize = visible + BEHIND + 2;
    this.tiles = [];
    for (let i = 0; i < this.poolSize; i++) {
      const tile = createTile(kind, { caption });
      this.track.appendChild(tile.el);
      this.tiles.push(tile);
    }
    this.pool = createPool(this.poolSize, {
      onAssign: (slot, index) => {
        const tile = this.tiles[slot];
        setTransform(tile.el, 'translateX(' + index * this.step + 'px)');
        tile.el.style.visibility = '';
        fillTile(tile, this.items[index]);
      },
      onHide: slot => {
        this.tiles[slot].el.style.visibility = 'hidden';
      },
    });
    this.render();
  }

  setItems(items, keepKey) {
    this.items = items;
    if (keepKey) {
      const i = items.findIndex(it => it.ratingKey === keepKey);
      this.index = i >= 0 ? i : Math.min(this.index, items.length - 1);
    } else {
      this.index = Math.min(this.index, Math.max(0, items.length - 1));
    }
    this.pool.invalidate();
    for (const t of this.tiles) t.item = undefined;
    this.render();
  }

  /** Shows or hides the playing album's mark on every tile; the owner calls it when the music session changes. */
  markPlaying() {
    for (const tile of this.tiles) markTile(tile);
  }

  setTitle(title) {
    setText(this.titleEl, title);
  }

  current() {
    return this.items[this.index];
  }

  setActive(on) {
    this.active = on;
    toggleClass(this.el, 'active', on);
  }

  focusIndex(i) {
    if (!this.items.length) return;
    this.index = Math.max(0, Math.min(this.items.length - 1, i));
    this.render();
    if (this.onFocus) this.onFocus(this.current(), this.index);
  }

  // Returns false at the edges so the parent can decide what to do.
  move(dx) {
    const next = this.index + dx;
    if (next < 0 || next >= this.items.length) return false;
    this.index = next;
    this.render();
    if (this.onFocus) this.onFocus(this.current(), this.index);
    return true;
  }

  select() {
    if (this.onSelect && this.current()) this.onSelect(this.current(), this);
  }

  render() {
    const first = Math.max(0, this.index - BEHIND);
    this.pool.show(first, Math.min(this.items.length, first + this.poolSize));
    setTransform(this.track, 'translateX(' + -this.index * this.step + 'px)');
  }
}
