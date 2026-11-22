// Slot bookkeeping shared by Row and Grid. No imports, no DOM: the callbacks
// do the DOM work, so the logic is testable on its own.

const UNKNOWN = -2; // contents unknown: re-assign if in range, hide if not
const EMPTY = -1; // hidden

/**
 * @typedef {object} PoolCallbacks
 * @property {(slot: number, index: number) => void} onAssign
 * @property {(slot: number) => void} onHide
 */

/**
 * @typedef {object} Pool
 * @property {(first: number, last: number) => void} show
 * @property {() => void} invalidate
 */

/**
 * Slot bookkeeping for a fixed set of recycled slots. Slot = index % size.
 * Allocation-free: callbacks, no arrays per call. Range must not exceed size.
 * `show(first, last)` shows indices first..last-1: onAssign fires only when a
 * slot's index changes; onHide fires once when a slot leaves the window.
 * `invalidate()` makes every slot re-assign on the next show.
 * @param {number} size
 * @param {PoolCallbacks} cb
 * @returns {Pool}
 */
export function createPool(size, cb) {
  const held = new Int32Array(size).fill(UNKNOWN);
  return {
    show(first, last) {
      for (let i = first; i < last; i++) {
        const slot = i % size;
        if (held[slot] !== i) {
          held[slot] = i;
          cb.onAssign(slot, i);
        }
      }
      for (let slot = 0; slot < size; slot++) {
        const i = held[slot];
        if (i !== EMPTY && (i < first || i >= last)) {
          held[slot] = EMPTY;
          cb.onHide(slot);
        }
      }
    },
    invalidate() {
      held.fill(UNKNOWN);
    },
  };
}

/**
 * Pure grid cursor. Returns the next index, or -1 for no move.
 * Down into a short last row lands on the last item.
 * @param {number} index
 * @param {number} dx
 * @param {number} dy
 * @param {number} total
 * @param {number} cols
 * @returns {number}
 */
export function gridMove(index, dx, dy, total, cols) {
  const col = index % cols;
  let next = index;
  if (dx) {
    if (col + dx < 0 || col + dx >= cols) return -1;
    next += dx;
  }
  if (dy) next += dy * cols;
  if (next < 0) return -1;
  if (next >= total) {
    if (dy > 0 && Math.floor(next / cols) < Math.ceil(total / cols)) next = total - 1;
    else return -1;
  }
  return next === index ? -1 : next;
}
