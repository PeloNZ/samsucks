// A part of a page that loads on its own: hidden until its data lands, then faded in by opacity.
// A loader shows only when the data takes `LOADER_MS` or more.
import { h, toggleClass } from '../util/dom.js';
import { realTimers } from '../util/timers.js';

export const LOADER_MS = 100;

/**
 * @param {HTMLElement} el  The part. It gets `part`, and `on` once `done()` runs.
 * @param {HTMLElement} loaderParent  Where the loader goes.
 * @param {string} loaderClass  Extra class of the loader.
 * @param {import('../util/timers.js').Timers} [timers]
 */
export function createPart(el, loaderParent, loaderClass, timers = realTimers) {
  el.classList.add('part');
  const loader = h('div', 'part-loader ' + loaderClass, loaderParent);
  const timer = timers.setTimeout(() => toggleClass(loader, 'on', true), LOADER_MS);
  return {
    /** The data landed, or failed: stop the loader and show the part. */
    done() {
      timers.clearTimeout(timer);
      toggleClass(loader, 'on', false);
      toggleClass(el, 'on', true);
    },
  };
}
