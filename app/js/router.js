// Screen stack. Screens below the top stay in the DOM but hidden, so going
// back is instant and keeps its scroll/focus state.
//
// A screen is { el, ambience?, onKey(action) -> bool?, onShow?(), onHide?(), destroy?() }.
// The router calls ambience.restore() before onShow() whenever a screen is revealed.
import { setHandler } from './input.js';
import { exitApp } from './platform/tizen.js';

/** @typedef {import('../../types/screen').Screen} Screen */

/** @type {Screen[]} */
const stack = [];
/** @type {HTMLElement | null} */
let root = null;
/** @type {((action: string) => boolean | void) | null} */
let globalKey = null;
/** @type {((action: string) => boolean | void) | null} */
let beforeScreenKey = null;
/** @type {Set<() => void>} */
const topListeners = new Set();
const topChanged = () => topListeners.forEach(fn => fn());

/**
 * Calls `fn` each time another screen comes to the top, before its onShow.
 * @param {() => void} fn
 * @returns {() => void} Unsubscribes.
 */
export function onTopChange(fn) {
  topListeners.add(fn);
  return () => topListeners.delete(fn);
}

/**
 * @param {HTMLElement} container
 * @param {(action: string) => boolean | void} [onGlobalKey]  Runs when the top screen does not take the key.
 * @param {(action: string) => boolean | void} [onBeforeScreenKey]  Runs before the top screen on every key.
 */
export function init(container, onGlobalKey, onBeforeScreenKey) {
  root = container;
  globalKey = onGlobalKey || null;
  beforeScreenKey = onBeforeScreenKey || null;
  setHandler(action => {
    if (beforeScreenKey && beforeScreenKey(action) === true) return true;
    const top = stack[stack.length - 1];
    if (top && top.onKey && top.onKey(action) === true) return true;
    if (globalKey && globalKey(action) === true) return true;
    if (action === 'back') {
      back();
      return true;
    }
    return false;
  });
}

/** @param {Screen} screen */
function hide(screen) {
  screen.el.classList.add('hidden');
  if (screen.onHide) screen.onHide();
}

/** @param {Screen} screen */
function reveal(screen) {
  screen.el.classList.remove('hidden');
  if (screen.ambience) screen.ambience.restore();
  if (screen.onShow) screen.onShow();
}

/** @param {Screen} screen */
export function push(screen) {
  const top = stack[stack.length - 1];
  if (top) hide(top);
  stack.push(screen);
  root.appendChild(screen.el);
  topChanged(); // before onShow, so a screen measures its layout with the page state the listeners set
  reveal(screen);
}

/** @param {Screen} screen */
export function replace(screen) {
  const top = stack.pop();
  if (top) destroy(top);
  push(screen);
}

// Clear everything and start over from one screen (sign in/out, server switch).
/** @param {Screen} screen */
export function reset(screen) {
  while (stack.length) destroy(stack.pop());
  push(screen);
}

/** @param {Screen} screen */
function destroy(screen) {
  if (screen.onHide) screen.onHide();
  if (screen.destroy) screen.destroy();
  if (screen.el.parentNode) screen.el.parentNode.removeChild(screen.el);
}

export function back() {
  if (stack.length <= 1) {
    exitApp();
    return;
  }
  destroy(stack.pop());
  topChanged();
  reveal(stack[stack.length - 1]);
}

/** @returns {Screen | undefined} */
export function top() {
  return stack[stack.length - 1];
}
