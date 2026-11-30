// Remote media keys for music. They act on the music session from every screen while music plays or is paused.
// The handler never calls preventDefault().
import { top } from '../router.js';
import { music } from './session.js';

const SEEK_MS = 10000;

/**
 * @typedef {object} KeySession
 * @property {() => string} state
 * @property {() => number} time
 * @property {() => number} duration
 * @property {() => void} pause
 * @property {() => void} resume
 * @property {() => void} stop
 * @property {() => unknown} resumable
 * @property {() => Promise<void>} resumeStored
 * @property {(ms: number) => void} seek
 * @property {() => unknown} next
 * @property {() => void} previous
 */

/**
 * @param {KeySession} session
 * @param {() => { ownsMediaKeys?: boolean } | undefined} [top]  The top screen; one with `ownsMediaKeys` (the video player) keeps every media key.
 * @returns {{ onKey: (action: string) => boolean, onUnhandled: (action: string) => boolean }} Both return true when they took the action.
 */
export function createMusicKeys(session, top = () => undefined) {
  const seekBy = ms => {
    const to = session.time() + ms;
    const end = session.duration();
    session.seek(Math.max(0, end > 0 ? Math.min(to, end) : to));
  };
  const state = () => session.state();
  // While the queue loads, nothing plays: Pause and Play/Pause cancel the waiting play.
  const cancelOrPause = () => (state() === 'loading' ? session.stop() : session.pause());
  /** @type {Record<string, () => void>} */
  const actions = {
    playpause: () => (state() === 'paused' ? session.resume() : cancelOrPause()),
    play: () => state() === 'paused' && session.resume(),
    pause: () => (state() === 'loading' ? session.stop() : state() === 'playing' && session.pause()),
    stop: () => session.stop(),
    ff: () => seekBy(SEEK_MS),
    rw: () => seekBy(-SEEK_MS),
    nexttrack: () => session.next(),
    prevtrack: () => session.previous(),
  };
  return {
    /** Runs when no screen took the key: Play or Play/Pause with music stopped resumes the stored queue, on the same screen. */
    onUnhandled(action) {
      if ((action !== 'play' && action !== 'playpause') || session.state() !== 'stopped' || !session.resumable()) return false;
      session.resumeStored();
      return true;
    },
    onKey(action) {
      const owner = top();
      if (owner && owner.ownsMediaKeys) return false;
      if (session.state() === 'stopped' || !Object.prototype.hasOwnProperty.call(actions, action)) return false;
      actions[action]();
      return true;
    },
  };
}

/** The app's music keys, on the app's music session. */
export const musicKeys = createMusicKeys(music, top);
