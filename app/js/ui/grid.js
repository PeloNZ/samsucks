// Vertical, virtualized poster grid for whole libraries.
// Each row is its own compositor layer, so scrolling only re-rasterizes the one
// row that gets recycled with new posters. The track moves by transform; the
// focus ring moves horizontally on its own layer.
import { h, setTransform } from '../util/dom.js';
import { createPool, gridMove } from './pool.js';
import { createTile, fillTile, markTile } from './tile.js';
import { registry } from '../features/index.js';

/**
 * @typedef {object} GridOptions
 * @property {number} [cols]
 * @property {string} [kind]
 * @property {number} [gapX]
 * @property {number} [gapY]
 * @property {number} [captionH]
 * @property {number} [top]
 * @property {number} [height]
 * @property {(index: number) => any} getItem
 * @property {(item: any, index: number) => void} [onFocus]
 * @property {(item: any, index: number) => void} [onSelect]
 * @property {(start: number, end: number) => void} [onNeed] Item range to load.
 * @property {(start: number, end: number) => void} [onWarm] Item range just past the pool, for poster prefetch.
 */

export class Grid {
  /** @param {GridOptions} options */
  constructor({
    cols = 7,
    kind = 'grid',
    gapX = 41,
    gapY = 28,
    captionH = 70,
    top = 0,
    height = 1080,
    getItem,
    onFocus,
    onSelect,
    onNeed,
    onWarm,
  }) {
    this.cols = cols;
    this.size = registry.kinds[kind];
    this.stepX = this.size.w + gapX;
    this.stepY = this.size.h + captionH + gapY;
    this.getItem = getItem;
    this.onFocus = onFocus;
    this.onSelect = onSelect;
    this.onNeed = onNeed;
    this.onWarm = onWarm;
    this._index = 0;
    this._total = 0;
    this.scrollRow = 0;

    this.el = h('div', 'grid');
    this.el.style.top = top + 'px';
    this.el.style.height = height + 'px';
    this.track = h('div', 'grid-track', this.el);
    this.ring = h('div', 'ring on', this.track);
    this.ring.style.width = this.size.w + 16 + 'px';
    this.ring.style.height = this.size.h + 16 + 'px';

    this.visibleRows = Math.ceil(height / this.stepY) + 1;
    // Rows that fit whole under the track's 12 px top; the last one needs no gap below it.
    const fitRows = Math.floor((height - 12 - this.size.h - captionH) / this.stepY) + 1;
    this.rowsAbove = Math.max(0, Math.min(1, fitRows - 1));
    this.poolRows = this.visibleRows + 2;
    this.rows = [];
    for (let r = 0; r < this.poolRows; r++) {
      const rowEl = h('div', 'grid-row', this.track);
      const tiles = [];
      for (let c = 0; c < cols; c++) {
        const tile = createTile(kind, { caption: true });
        setTransform(tile.el, 'translateX(' + c * this.stepX + 'px)');
        rowEl.appendChild(tile.el);
        tiles.push(tile);
      }
      this.rows.push({ el: rowEl, tiles });
    }
    this.pool = createPool(this.poolRows, {
      onAssign: (slot, r) => this.fillRow(this.rows[slot], r),
      onHide: slot => {
        this.rows[slot].el.style.visibility = 'hidden';
      },
    });
    // No onNeed here: the owner may not hold the grid yet. The first fill comes
    // from reset(), setTotal(), refresh() or focusIndex().
    this.place();
  }

  get index() {
    return this._index;
  }

  get total() {
    return this._total;
  }

  /** The focused row. */
  get row() {
    return Math.floor(this._index / this.cols);
  }

  get rowCount() {
    return Math.ceil(this._total / this.cols);
  }

  /** Total 0, index 0, repaint. */
  reset() {
    this._total = 0;
    this._index = 0;
    this.refresh();
  }

  setTotal(total) {
    this._total = total;
    this.refresh();
  }

  current() {
    return this.getItem(this._index);
  }

  // Data for some rows arrived: re-fill whatever is on screen.
  refresh() {
    this.pool.invalidate();
    this.render();
  }

  move(dx, dy) {
    const next = gridMove(this._index, dx, dy, this._total, this.cols);
    if (next < 0) return false;
    this.focusIndex(next);
    return true;
  }

  /** Move by n rows, clamped to the first and last item. */
  moveRows(n) {
    this.focusIndex(this._index + n * this.cols);
  }

  focusIndex(i) {
    this._index = Math.max(0, Math.min(this._total - 1, i));
    this.render();
    if (this.onWarm) {
      // The row just past the recycled pool.
      const start = (this.row + this.poolRows - 1) * this.cols;
      this.onWarm(start, Math.min(start + this.cols, this._total));
    }
    if (this.onFocus) this.onFocus(this.current(), this._index);
  }

  select() {
    const item = this.current();
    if (item && this.onSelect) this.onSelect(item, this._index);
  }

  /** Shows or hides the playing album's mark on every tile; the owner calls it when the music session changes. */
  markPlaying() {
    for (const row of this.rows) for (const tile of row.tiles) markTile(tile);
  }

  fillRow(slot, r) {
    slot.el.style.visibility = '';
    setTransform(slot.el, 'translateY(' + r * this.stepY + 'px)');
    for (let c = 0; c < this.cols; c++) {
      const i = r * this.cols + c;
      const tile = slot.tiles[c];
      if (i < this._total) {
        tile.el.style.visibility = '';
        fillTile(tile, this.getItem(i) || null);
      } else {
        tile.el.style.visibility = 'hidden';
      }
    }
  }

  render() {
    // Keep the focused row second from the top (first row at the very top).
    // A grid too short for two rows puts the focused row at the top.
    this.scrollRow = Math.max(0, this.row - this.rowsAbove);
    const firstRow = Math.max(0, this.scrollRow - 1);
    const lastRow = Math.min(this.rowCount, firstRow + this.poolRows);
    this.pool.show(firstRow, lastRow);
    if (this.onNeed) this.onNeed(firstRow * this.cols, lastRow * this.cols + this.cols * 4);
    this.place();
  }

  place() {
    setTransform(this.track, 'translateY(' + -this.scrollRow * this.stepY + 'px)');
    const col = this._index % this.cols;
    setTransform(this.ring, 'translate(' + (col * this.stepX - 8) + 'px,' + (this.row * this.stepY - 8) + 'px)');
  }
}
