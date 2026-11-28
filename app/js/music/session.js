// Music session: the server play queue, the window of it the TV holds, the current item and the audio player.
// It lives outside any screen, so music keeps playing across navigation. No DOM, router or screen.
import { error } from '../util/log.js';

/**
 * @typedef {object} AudioPlayer
 * @property {(url: string) => void} open  Opens and plays the URL.
 * @property {() => void} restart          Plays the open track from its start; does nothing after a stop.
 * @property {() => void} stop             Stops and releases the media.
 */

/**
 * @typedef {object} AudioListener
 * @property {() => void} onEnd
 * @property {(message: string) => void} onError
 */

/**
 * What to play: the source (an album or an artist), from its first track or from `track`, or shuffled.
 * @typedef {object} PlaySource
 * @property {{ ratingKey: string }} [album]
 * @property {{ ratingKey: string }} [artist]
 * @property {{ key: string }} [track]
 * @property {boolean} [shuffle]
 */

/**
 * @typedef {object} MusicDeps
 * @property {() => import('../plex/server.js').Server | null} getServer
 * @property {() => number | null} getUserId
 * @property {{ get: (key: string, fallback?: any) => any, set: (key: string, value: any) => void }} store
 * @property {(listener: AudioListener) => AudioPlayer} createAudio
 * @property {{ hidden: boolean, addEventListener: (type: string, fn: () => void) => void }} doc
 */

const WINDOW = 50; // items each side of the center in a window read
const POST_WINDOW = 10; // items each side of the selected item in the server's answer to POST /playQueues
const NEAR = 10; // read again when the current item is this close to the end of the held window

/** Store key of the queue to resume: `{ queueId, itemId, userId, serverId }`. */
export const STORE_KEY = 'musicQueue';

/** @param {MusicDeps} deps */
export function createMusicSession({ getServer, getUserId, store, createAudio, doc }) {
  /** @type {AudioPlayer | null} */
  let player = null;
  let queueId = 0;
  let items = [];
  let index = -1;
  let atEnd = false; // the held window reaches the end of the queue
  let generation = 0;
  /** @type {Promise<void> | null} */
  let reading = null;
  let readingGen = 0;
  /** @type {Set<() => void>} */
  const listeners = new Set();
  const changed = () => listeners.forEach(fn => fn());

  /**
   * The `uri` of the source: the metadata item of the album or the artist.
   * @param {import('../plex/server.js').Server} server
   * @param {PlaySource} source
   */
  function sourceUri(server, { album, artist }) {
    const item = /** @type {{ ratingKey: string }} */ (album || artist);
    return 'server://' + server.id + '/com.plexapp.plugins.library/library/metadata/' + item.ratingKey;
  }

  function playIndex(i) {
    const server = getServer();
    index = i;
    const item = items[i];
    store.set(STORE_KEY, { queueId, itemId: item.playQueueItemID, userId: getUserId(), serverId: server.id });
    if (!player) {
      player = createAudio({
        onEnd: () => next(),
        onError: message => {
          error('music track failed', items[index] && items[index].ratingKey, message);
          stop();
        },
      });
    }
    player.open(server.url(item.Media[0].Part[0].key));
    changed();
  }

  // Holds an answer's items and keeps `currentId` current. `size` is how many items each side of
  // `centerId` the answer could hold; fewer after the center means the queue ends inside the window.
  function hold(metadata, centerId, size, currentId) {
    items = metadata || [];
    const center = items.findIndex(it => it.playQueueItemID === centerId);
    atEnd = items.length - 1 - center < size;
    index = items.findIndex(it => it.playQueueItemID === currentId);
  }

  // Reads the window around the current item. The server's selection does not move without a timeline,
  // so every read names its center.
  function refill() {
    if (atEnd) return Promise.resolve();
    // A read for an earlier play or stop never answers this one, so only a read of this generation is shared.
    if (reading && readingGen === generation) return reading;
    const gen = generation;
    const centerId = items[index].playQueueItemID;
    const read = getServer()
      .playQueue(queueId, { window: WINDOW, center: centerId })
      .then(
        mc => {
          if (gen === generation) hold(mc.Metadata, centerId, WINDOW, items[index].playQueueItemID);
        },
        e => {
          if (gen === generation) error('music window read failed', queueId, e);
        },
      )
      // Not .finally: Chromium 56 lacks it. A failed read leaves the window as it was.
      .then(() => {
        if (reading === read) reading = null;
      });
    reading = read;
    readingGen = gen;
    return read;
  }

  function refillIfNear() {
    if (!atEnd && items.length - 1 - index <= NEAR) refill();
  }

  // Stops playback. The queue stays stored for resume.
  function stop() {
    generation++;
    index = -1;
    if (player) player.stop();
    changed();
  }

  // Music stops when the user leaves the app: the page is hidden.
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) stop();
  });

  async function next() {
    const gen = generation;
    if (index + 1 >= items.length) await refill();
    if (gen !== generation) return; // a stop or a new play came while the window read ran
    if (index + 1 >= items.length) return stop();
    playIndex(index + 1);
    refillIfNear();
  }

  return {
    /** @param {PlaySource} source */
    async play(source) {
      const { track, shuffle } = source;
      const gen = ++generation;
      const server = getServer();
      const uri = sourceUri(server, source);
      const mc = await server.createPlayQueue({ uri, key: track && track.key, shuffle });
      if (gen !== generation) return;
      queueId = mc.playQueueID;
      hold(mc.Metadata, mc.playQueueSelectedItemID, POST_WINDOW, mc.playQueueSelectedItemID);
      if (index < 0) {
        error('play queue has no selected item', mc.playQueueID, 'size', mc.size, 'uri', uri);
        return stop();
      }
      playIndex(index);
      refillIfNear();
    },

    stop,

    /** Stops playback and removes the stored queue: it belongs to the user who leaves. */
    clear() {
      stop();
      store.set(STORE_KEY, undefined);
    },

    /**
     * Calls `fn` when the current item changes or playback stops.
     * @param {() => void} fn
     * @returns {() => void} Unsubscribes.
     */
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    /** The queue item that plays now, or null. */
    current() {
      return index >= 0 ? items[index] : null;
    },
  };
}

/** @typedef {ReturnType<typeof createMusicSession>} MusicSession */

/** @type {MusicSession | null} */
let active = null;

/**
 * Makes the app's music session. `boot()` calls it once.
 * @param {MusicDeps} deps
 */
export function initMusic(deps) {
  active = createMusicSession(deps);
  return active;
}

/**
 * The app's music session. Before `initMusic` nothing plays, so each call does nothing.
 * Typed as the session, so a session method this object lacks is a type error.
 * @type {MusicSession}
 */
export const music = {
  play: source => (active ? active.play(source) : Promise.resolve()),
  stop: () => {
    if (active) active.stop();
  },
  clear: () => {
    if (active) active.clear();
  },
  /** @param {() => void} fn */
  onChange: fn => (active ? active.onChange(fn) : () => {}),
  current: () => (active ? active.current() : null),
};
