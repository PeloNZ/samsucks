// The open and closed state both overlays over a page share: an element with the 'open' class, and a flag the page reads to give the overlay every key.
import { toggleClass } from '../util/dom.js';

/** @param {HTMLElement} el */
export function createOverlay(el) {
  let open = false;
  return {
    get isOpen() {
      return open;
    },
    open() {
      open = true;
      toggleClass(el, 'open', true);
    },
    close() {
      open = false;
      toggleClass(el, 'open', false);
    },
  };
}
