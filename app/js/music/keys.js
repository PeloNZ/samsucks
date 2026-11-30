// Remote media keys for music. They act on the music session from every screen while music plays, is paused or loads.
// The handler never calls preventDefault().

const SEEK_MS = 10000;

/**
 * @typedef {object} KeySession
 * @property {() => string} state
 * @property {() => number} time
 * @property {() => number} duration
 * @property {() => void} pause
 * @property {() => void} resume
 * @property {() => void} stop
 * @property {() => void} toggle
 * @property {() => unknown} resumable
 * @property {() => Promise<void>} resumeStored
 * @property {(ms: number) => void} seek
 * @property {() => unknown} next
 * @property {() => void} previous
 */

/**
 * @param {KeySession} session
 * @param {() => { ownsMediaKeys?: boolean } | undefined} top  The top screen; one with `ownsMediaKeys` (the video player) keeps every media key.
 * @returns {{ onKey: (action: string) => boolean, onUnhandled: (action: string) => boolean }} Both return true when they took the action.
 */
export function createMusicKeys(session, top) {
  const seekBy = ms => {
    const to = session.time() + ms;
    const end = session.duration();
    session.seek(Math.max(0, end > 0 ? Math.min(to, end) : to));
  };
  const state = () => session.state();
  // While a play waits for its queue, Pause and Play/Pause cancel it.
  /** @type {Record<string, () => void>} */
  const actions = {
    playpause: () => session.toggle(),
    play: () => state() === 'paused' && session.resume(),
    pause: () => state() !== 'paused' && session.toggle(),
    stop: () => session.stop(),
    ff: () => seekBy(SEEK_MS),
    rw: () => seekBy(-SEEK_MS),
    nexttrack: () => session.next(),
    prevtrack: () => session.previous(),
  };
  return {
    /** Runs when no screen took the key: Play or Play/Pause with music stopped resumes the stored queue, on the same screen. */
    onUnhandled(action) {
      if ((action !== 'play' && action !== 'playpause') || state() !== 'stopped' || !session.resumable()) return false;
      session.resumeStored();
      return true;
    },
    onKey(action) {
      const owner = top();
      if (owner && owner.ownsMediaKeys) return false;
      if (state() === 'stopped' || !Object.prototype.hasOwnProperty.call(actions, action)) return false;
      actions[action]();
      return true;
    },
  };
}
