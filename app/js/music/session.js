// Music session: the server play queue, the window of it the TV holds, the current item and the audio player.
// It lives outside any screen, so music keeps playing across navigation. No DOM, router or screen.

/**
 * @typedef {object} AudioPlayer
 * @property {(url: string) => void} open  Opens and plays the URL.
 * @property {() => void} stop             Stops and releases the media.
 */

/**
 * @typedef {object} AudioListener
 * @property {() => void} onEnd
 * @property {(message: string) => void} onError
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
const POST_WINDOW = 10; // items each side of the selected item in the POST answer (probe row 7)
const NEAR = 10; // read again when the current item is this close to the end of the held window

/** Store key of the queue to resume: `{ queueId, itemId, userId, serverId }`. */
export const STORE_KEY = 'musicQueue';

/** @param {MusicDeps} deps */
export function createMusicSession({ getServer, getUserId, store, createAudio }) {
  /** @type {AudioPlayer | null} */
  let player = null;
  let queueId = 0;
  let items = [];
  let index = -1;
  let atEnd = false; // the held window reaches the end of the queue
  let generation = 0;
  /** @type {Promise<void> | null} */
  let reading = null;

  const albumUri = (server, album) => 'server://' + server.id + '/com.plexapp.plugins.library/library/metadata/' + album.ratingKey;

  function playIndex(i) {
    const server = getServer();
    index = i;
    const item = items[i];
    store.set(STORE_KEY, { queueId, itemId: item.playQueueItemID, userId: getUserId(), serverId: server.id });
    if (!player) player = createAudio({ onEnd: () => next(), onError() {} });
    player.open(server.url(item.Media[0].Part[0].key));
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
    if (reading) return reading;
    const gen = generation;
    const centerId = items[index].playQueueItemID;
    reading = getServer()
      .playQueue(queueId, { window: WINDOW, center: centerId })
      .then(mc => {
        if (gen === generation) hold(mc.Metadata, centerId, WINDOW, items[index].playQueueItemID);
      })
      .finally(() => {
        reading = null;
      });
    return reading;
  }

  function refillIfNear() {
    if (!atEnd && items.length - 1 - index <= NEAR) refill();
  }

  async function next() {
    if (index + 1 >= items.length) await refill();
    if (index + 1 >= items.length) return;
    playIndex(index + 1);
    refillIfNear();
  }

  return {
    /**
     * Plays an album: from its first track, from `track`, or shuffled.
     * @param {{ album: { ratingKey: string }, track?: { key: string }, shuffle?: boolean }} source
     */
    async play({ album, track, shuffle }) {
      const gen = ++generation;
      const server = getServer();
      const mc = await server.createPlayQueue({ uri: albumUri(server, album), key: track && track.key, shuffle });
      if (gen !== generation) return;
      queueId = mc.playQueueID;
      hold(mc.Metadata, mc.playQueueSelectedItemID, POST_WINDOW, mc.playQueueSelectedItemID);
      playIndex(index);
      refillIfNear();
    },

    /** The queue item that plays now, or null. */
    current() {
      return index >= 0 ? items[index] : null;
    },
  };
}
