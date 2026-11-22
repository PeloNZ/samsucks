// Clock and timer shapes that modules take as dependencies, so tests can move time by hand.

/** @typedef {{ now(): number, setTimeout(fn: () => void, ms: number): any, clearTimeout(id: any): void }} Timers */
/** @typedef {Timers & { setInterval(fn: () => void, ms: number): any, clearInterval(id: any): void }} IntervalTimers */

// Wrappers, not bare references: the browser throws "Illegal invocation" for `timers.setTimeout(...)`.
/** @type {IntervalTimers} */
export const realTimers = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: id => clearTimeout(id),
  setInterval: (fn, ms) => setInterval(fn, ms),
  clearInterval: id => clearInterval(id),
};
