// Music session: the server play queue, the window of it the TV holds, the current item and the audio player.
// It lives outside any screen, so music keeps playing across navigation. No DOM, router or screen.
import { error } from '../util/log.js';

/**
 * @typedef {object} AudioPlayer
 * @property {(url: string) => void} open  Opens and plays the URL.
 * @property {() => void} restart          Plays the open track from its start; does nothing after a stop.
 * @property {() => void} stop             Stops and releases the media.
 * @property {() => void} pause            Pauses the open track.
 * @property {() => void} resume           Plays the paused track on.
 * @property {(ms: number) => void} seek   Moves to a position in the open track; does nothing before the track is ready.
 * @property {() => number} time           The position in the open track in ms; 0 before it is ready or after a stop.
 */

/**
 * @typedef {object} AudioListener
 * @property {() => void} onEnd
 * @property {(message: string) => void} onError
 */

/**
 * What the queue is made from: an album, an artist, a playlist, a radio station or one track (a search result). A
 * station has a `key` and no ratingKey.
 * @typedef {object} QueueSource
 * @property {'album' | 'artist' | 'playlist' | 'station' | 'track'} kind
 * @property {{ ratingKey?: string, key?: string, title?: string, thumb?: string, UltraBlurColors?: any }} item
 */

/**
 * What to play: a source, from its first track, from `track`, or shuffled.
 * @typedef {QueueSource & { track?: { key: string }, shuffle?: boolean }} PlaySource
 */

/**
 * @typedef {object} MusicDeps
 * @property {() => import('../plex/server.js').Server | null} getServer
 * @property {() => number | null} getUserId
 * @property {{ get: (key: string, fallback?: any) => any, set: (key: string, value: any) => void }} store
 * @property {(listener: AudioListener) => AudioPlayer} createAudio
 * @property {{ hidden: boolean, addEventListener: (type: string, fn: () => void) => void }} doc
 * @property {import('../util/timers.js').IntervalTimers} [timers]  Drives the 10 s timeline report; without it the session reports on state changes only.
 * @property {(item: any) => boolean} [canPlay]  True when the device plays the track's file directly; others play through
 *   a server mp3 transcode. Without it every track plays directly.
 */

const WINDOW = 50; // items each side of the center in a window read
const POST_WINDOW = 10; // items each side of the selected item in the server's answer to POST /playQueues
const RESTART_AFTER = 3000; // Previous restarts an item played longer than this (ms)
const REPORT_MS = 10000; // timeline report period while a track plays
const NEAR = 10; // read again when the current item is this close to the end of the held window
const MAX_FAILURES = 3; // this many playback errors in a row stop playback
/** The message after a playback error. */
export const CANT_PLAY = "Can't play on this device";

/** Store key of the queue to resume: `{ queueId, itemId, userId, serverId, title, artist, kind, from, key }`; title and artist name the item; kind, from and key name the source. */
export const STORE_KEY = 'musicQueue';

/**
 * The key that names a queue source's item: `ratingKey`, or `key` for a station, which has no `ratingKey`.
 * @param {{ ratingKey?: string, key?: string }} item
 */
export const sourceKey = item => item.ratingKey || item.key;

/** @param {MusicDeps} deps */
export function createMusicSession({ getServer, getUserId, store, createAudio, doc, timers, canPlay = () => true }) {
  /** @type {AudioPlayer | null} */
  let player = null;
  let queueId = 0;
  let items = [];
  let index = -1;
  let paused = false;
  /**
   * The play that has an open timeline report, or null. Each play of an item is its own record, so a replay of the same
   * item (repeat-one, Previous) never mixes its count with the play before it.
   * @type {{ item: any, counted: boolean } | null}
   */
  let reported = null;
  /** The last `stopped` report sent; it resolves when the server answered it or the report failed. */
  let lastStopped = Promise.resolve();
  let reportTimer = null;
  /** @type {QueueSource | null} What the queue was made from. */
  let source = null;
  let atEnd = false; // the held window reaches the end of the queue
  let shuffled = false;
  /** @type {'off' | 'all' | 'one'} */
  let repeat = 'off';
  let generation = 0;
  /** @type {Promise<void> | null} */
  let reading = null;
  let readingGen = 0;
  let order = 0; // goes up when the server reorders the queue: a read sent before then holds the old order
  let readingOrder = 0;
  /** @type {Promise<void> | null} The shuffle or unshuffle request that is pending. */
  let reordering = null;
  let heldOrder = 0; // the queue order of the window held now
  /** Ratings this session set, by ratingKey, so a window read that holds an older copy of an item keeps them. */
  const ratings = new Map();
  let failures = 0; // playback errors in a row
  let notice = ''; // the message after a playback error
  /** @type {string | null} The id of the server transcode that serves the open track. */
  let transcode = null;
  let transcodeSeq = 0;
  let starting = false; // a play waits for its queue
  /** @type {QueueSource | null} The source of the play that waits for its queue. */
  let pending = null;
  let playSeq = 0; // the newest play() call; an older one's answer is dropped
  let userStops = 0; // stops the user asked for; one drops a play that waits for its queue
  let continuous = false; // a station: the server adds items as it plays, so the queue has no end and no repeat
  /** @type {Set<() => void>} */
  const listeners = new Set();
  const changed = () => listeners.forEach(fn => fn());

  // The `uri` of a metadata item: an album or an artist.
  const itemUri = (server, item) => 'server://' + server.id + '/com.plexapp.plugins.library/library/metadata/' + item.ratingKey;

  function playIndex(i) {
    const server = getServer();
    index = i;
    paused = false;
    const item = items[i];
    closeItem(player ? player.time() : 0, false);
    store.set(STORE_KEY, {
      queueId,
      itemId: item.playQueueItemID,
      userId: getUserId(),
      serverId: server.id,
      title: item.title,
      artist: item.grandparentTitle,
      kind: source && source.kind, // a resumed queue keeps what it was made from
      from: source && source.item.title,
      key: source && sourceKey(source.item),
    });
    if (!player) {
      player = createAudio({
        onEnd: () => {
          closeItem(0, true);
          failures = 0;
          if (notice) setNotice('');
          if (repeat === 'one' && !continuous) return playIndex(index);
          return next();
        },
        onError: message => failed(message),
      });
    }
    const play = { item, counted: false };
    if (canPlay(item)) player.open(server.url(item.Media[0].Part[0].key));
    else {
      player.stop(); // the old track must not play on, or end, while the server prepares this one
      const id = 'samsucks-music-' + Date.now() + '-' + ++transcodeSeq;
      transcode = id;
      server.startMusicTranscode(item, id).then(
        url => {
          if (reported !== play) return;
          player.open(url); // an open plays, so a pause that came while the server prepared the track is applied again
          if (paused) player.pause();
        },
        e => {
          if (reported === play) failed(e && e.message);
        },
      );
    }
    reported = play;
    report('playing', play, 0);
    if (timers) reportTimer = timers.setInterval(() => report(paused ? 'paused' : 'playing', play, player.time()), REPORT_MS);
    changed();
  }

  // Sends a timeline report for a play and resolves with the server's answer. The server counts a play once a report
  // passes 90 % of the item, so an answer that says so marks the play as counted.
  function report(state, play, time) {
    const item = play.item;
    return getServer()
      .timeline({
        ratingKey: item.ratingKey,
        key: item.key,
        identifier: 'com.plexapp.plugins.library',
        playQueueItemID: item.playQueueItemID,
        state,
        time: Math.floor(time),
        duration: Math.floor(item.duration || 0),
      })
      .then(answer => {
        if (answer && answer.MediaContainer && answer.MediaContainer.playbackState === 'complete') play.counted = true;
        return answer;
      });
  }

  // Ends the timeline report of the reported play with a `stopped` report. After a natural end the report is at the
  // item's full length, and the server counts the play. The play is scrobbled only when no answer for it said so.
  function closeItem(time, ended) {
    if (transcode) {
      const id = transcode;
      transcode = null;
      getServer()
        .stopMusicTranscode(id)
        .catch(e => error('music transcode stop failed', id, e));
    }
    if (!reported) return;
    const play = reported;
    const item = play.item;
    reported = null;
    if (reportTimer !== null) timers.clearInterval(reportTimer);
    reportTimer = null;
    const server = getServer();
    const sent = report('stopped', play, ended ? item.duration || 0 : time);
    lastStopped = sent.then(() => {});
    if (!ended) return;
    sent.then(() => {
      // A failed scrobble does not stop playback.
      if (!play.counted) server.scrobble(item.ratingKey).catch(e => error('music scrobble failed', item.ratingKey, e));
    });
  }

  // Holds an answer's items and keeps `currentId` current. `size` is how many items each side of
  // `centerId` the answer could hold; fewer after the center means the queue ends inside the window.
  function hold(metadata, centerId, size, currentId) {
    items = metadata || [];
    for (const it of items) if (ratings.has(it.ratingKey)) it.userRating = ratings.get(it.ratingKey);
    const center = items.findIndex(it => it.playQueueItemID === centerId);
    atEnd = !continuous && items.length - 1 - center < size;
    index = items.findIndex(it => it.playQueueItemID === currentId);
  }

  // Reads the window around the current item. The server's selection does not move without a timeline,
  // so every read names its center.
  function refill() {
    if (atEnd) return Promise.resolve();
    // A read for an earlier play, stop or queue order never answers this one, so only a read of the same generation
    // and order is shared.
    if (reading && readingGen === generation && readingOrder === order) return reading;
    const gen = generation;
    const ord = order;
    const centerId = items[index].playQueueItemID;
    const read = getServer()
      .playQueue(queueId, { window: WINDOW, center: centerId })
      .then(
        mc => {
          if (gen !== generation || ord !== order) return;
          const currentId = items[index].playQueueItemID;
          // The current item moved out of the read's window while it ran: keep the window held now.
          if (!(mc.Metadata || []).some(it => it.playQueueItemID === currentId)) return;
          hold(mc.Metadata, centerId, WINDOW, currentId);
          heldOrder = ord;
          changed(); // Up next is longer now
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
    readingOrder = ord;
    return read;
  }

  // Sets the rating of every held copy of the item and remembers it for later window reads.
  function setRating(key, value) {
    ratings.set(key, value);
    for (const it of items) if (it.ratingKey === key) it.userRating = value;
    changed();
  }

  function refillIfNear() {
    if (!atEnd && items.length - 1 - index <= NEAR) refill();
  }

  function setNotice(text) {
    notice = text;
    changed();
  }

  // A track that cannot play: show the message and play the next item. A run of errors, or an error on the last item,
  // stops playback and keeps the message.
  function failed(message) {
    if (index < 0) return;
    error('music track failed', items[index].ratingKey, message);
    failures++;
    notice = CANT_PLAY;
    if (failures >= MAX_FAILURES) return stop(true);
    closeItem(player.time(), false);
    next(true);
  }

  // A move the user asked for ends the error message and the run of errors.
  function userMove() {
    failures = 0;
    notice = '';
  }

  // Stops playback. The queue stays stored for resume. `keepNotice` keeps the message of the errors that stopped it.
  function stop(keepNotice) {
    generation++;
    if (!keepNotice) userMove();
    reordering = null; // a shuffle answer for this queue no longer counts
    closeItem(player ? player.time() : 0, false);
    index = -1;
    paused = false;
    if (player) player.stop();
    changed();
  }

  // The stored queue entry when it belongs to this user and server; one of another user or server is cleared.
  // Before a server is known nothing is decided.
  function storedEntry() {
    const entry = store.get(STORE_KEY);
    const server = getServer();
    if (!entry || !server) return null;
    if (entry.userId !== getUserId() || entry.serverId !== server.id || !entry.title) {
      store.set(STORE_KEY, undefined);
      return null;
    }
    return entry;
  }

  // Music stops when the user leaves the app: the page is hidden.
  // A stop the user asked for (Stop, leaving the app, another user): it also drops a play that waits for its queue.
  // The queue's own stop at its end or after errors does not.
  function userStop() {
    userStops++;
    starting = false;
    stop();
  }

  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) userStop();
  });

  // `afterError`: the session moves on from a track that failed, so a stop at the queue end keeps the message.
  async function next(afterError) {
    if (index < 0) return;
    const gen = generation;
    if (index + 1 >= items.length) await refill();
    // A shuffle while the read ran dropped its answer: wait for the read of the new order.
    if (index + 1 >= items.length && !atEnd && gen === generation) await refill();
    if (gen !== generation) return; // a stop or a new play came while the window read ran
    // Repeat-all restarts only at the real end of the queue, not after a window read that failed.
    if (index + 1 >= items.length) return repeat === 'all' && atEnd ? playFromStart() : stop(afterError === true);
    playIndex(index + 1);
    refillIfNear();
  }

  // Repeat-all: the server selects the queue's first item again; its answer holds no items, so a window read follows.
  async function playFromStart() {
    const gen = generation;
    const server = getServer();
    let mc;
    try {
      // A `stopped` report names the last item and moves the server's selection to it, so it must land before the reset.
      await lastStopped;
      await server.changePlayQueue(queueId, 'reset');
      mc = await server.playQueue(queueId, { window: WINDOW });
    } catch (e) {
      if (gen === generation) {
        error('music queue reset failed', queueId, e);
        stop();
      }
      return;
    }
    if (gen !== generation) return;
    hold(mc.Metadata, mc.playQueueSelectedItemID, WINDOW, mc.playQueueSelectedItemID);
    if (index < 0) return stop();
    playIndex(index);
    refillIfNear();
  }

  return {
    /** @param {PlaySource} request */
    // Until the new queue arrives, the queue that plays stays as it was: a failed play leaves it playing.
    async play({ kind, item, track, shuffle }) {
      const seq = ++playSeq;
      const stops = userStops; // a user's stop while the queue is made drops it
      const server = getServer();
      const target =
        kind === 'playlist'
          ? { playlistID: item.ratingKey }
          : kind === 'station'
            ? { uri: 'server://' + server.id + '/com.plexapp.plugins.library' + item.key }
            : { uri: itemUri(server, item) };
      starting = true;
      pending = { kind, item };
      changed();
      let mc;
      try {
        mc = await server.createPlayQueue({ ...target, key: track && track.key, shuffle });
      } catch (e) {
        if (seq === playSeq && stops === userStops) {
          starting = false;
          // With music playing, the failed choice leaves it alone.
          if (index < 0) setNotice(CANT_PLAY);
          else changed();
        }
        throw e;
      }
      if (seq !== playSeq || stops !== userStops) return;
      starting = false;
      generation++; // reads and moves of the old queue no longer count
      reordering = null;
      failures = 0;
      notice = '';
      queueId = mc.playQueueID;
      source = { kind, item };
      continuous = kind === 'station';
      shuffled = !!mc.playQueueShuffled;
      hold(mc.Metadata, mc.playQueueSelectedItemID, POST_WINDOW, mc.playQueueSelectedItemID);
      if (index < 0) {
        error('play queue has no selected item', mc.playQueueID, 'size', mc.size, 'source', target);
        return stop();
      }
      playIndex(index);
      refillIfNear();
    },

    /** Stops playback. The queue stays stored for resume. */
    stop: userStop,

    /**
     * Stops music and forgets the state of the user who leaves: ratings, repeat, shuffle, source and message. The stored
     * queue stays; it resumes only for the user who played it.
     */
    leave() {
      userStop();
      ratings.clear();
      repeat = 'off';
      shuffled = false;
      source = null;
      changed();
    },

    /**
     * The track of the queue stored by an earlier app run, while nothing plays: `{ title, grandparentTitle }`, or null.
     * A stored queue of another user or server is cleared.
     */
    resumable() {
      if (index >= 0) return null;
      const entry = storedEntry();
      return entry ? { title: entry.title, grandparentTitle: entry.artist } : null;
    },

    /**
     * Plays the stored queue from its selected item. Timeline reports move the server's selection, so the selected item
     * is the one that played last. A queue the server no longer has (404) is cleared.
     */
    async resumeStored() {
      // A play that waits for its queue wins: the user chose it after the stored queue.
      const entry = index < 0 && !starting ? storedEntry() : null;
      if (!entry) return;
      const gen = ++generation;
      reordering = null;
      failures = 0;
      notice = '';
      let mc;
      try {
        mc = await getServer().playQueue(entry.queueId, { window: WINDOW });
      } catch (/** @type {any} */ e) {
        if (gen !== generation) return;
        if (e && e.status === 404) {
          store.set(STORE_KEY, undefined);
          changed();
        } else error('music resume failed', entry.queueId, e);
        return;
      }
      if (gen !== generation || starting) return; // a play the user started during the read wins
      queueId = entry.queueId;
      source = entry.kind ? { kind: entry.kind, item: { title: entry.from, ratingKey: entry.key } } : null;
      continuous = entry.kind === 'station';
      shuffled = !!mc.playQueueShuffled;
      hold(mc.Metadata, mc.playQueueSelectedItemID, WINDOW, mc.playQueueSelectedItemID);
      if (index < 0) {
        error('stored queue has no selected item', entry.queueId);
        return stop();
      }
      playIndex(index);
      refillIfNear();
    },

    /** Plays the next item; after the last item playback stops. */
    next() {
      userMove();
      return next();
    },

    /**
     * Within 3 s of the start of an item, plays the item before it; later in an item, or on the first held item,
     * plays the current item again from its start.
     */
    previous() {
      if (index < 0) return;
      userMove();
      if (index === 0 || player.time() > RESTART_AFTER) {
        player.restart();
        if (paused) {
          paused = false;
          if (reported) report('playing', reported, 0);
          changed();
        }
        return;
      }
      playIndex(index - 1);
    },

    /**
     * Plays the queue item with this `playQueueItemID`; nothing when the held window lacks it.
     * @param {number} itemId
     */
    jump(itemId) {
      const i = items.findIndex(it => it.playQueueItemID === itemId);
      if (index < 0 || i < 0) return;
      userMove();
      playIndex(i);
      refillIfNear();
    },

    pause() {
      if (index < 0 || paused) return;
      paused = true;
      if (reported) report('paused', reported, player.time()); // between tracks no play is open
      player.pause();
      changed();
    },

    resume() {
      if (index < 0 || !paused) return;
      paused = false;
      if (reported) report('playing', reported, player.time());
      player.resume();
      changed();
    },

    /** @param {number} ms */
    seek(ms) {
      if (index >= 0) player.seek(ms);
    },

    /** The position in the current item in ms; 0 when nothing plays. */
    time() {
      return index >= 0 ? player.time() : 0;
    },

    /** The length of the current item in ms; 0 when nothing plays. */
    duration() {
      return index >= 0 ? items[index].duration || 0 : 0;
    },

    /** @returns {'loading' | 'playing' | 'paused' | 'stopped'} `loading`: a play waits for its queue; the old queue, if any, keeps playing until it arrives. */
    state() {
      return starting ? 'loading' : index < 0 ? 'stopped' : paused ? 'paused' : 'playing';
    },

    /**
     * True when the source of the queue that plays, is paused or is being made is this kind and item. `key` is the
     * item's ratingKey, or its `key` for a station.
     * @param {QueueSource['kind']} kind
     * @param {string} key
     */
    isSource(kind, key) {
      const from = starting ? pending : index >= 0 ? source : null;
      return !!key && !!from && from.kind === kind && sourceKey(from.item) === key;
    },

    /** True when this source is the one that plays or loads, not paused: what a Play button shows as Pause. */
    isPlayingSource(kind, key) {
      return this.isSource(kind, key) && this.state() !== 'paused';
    },

    /** The Play/Pause rule: a waiting play is cancelled, a paused track resumes, a playing one pauses. */
    toggle() {
      const state = this.state();
      if (state === 'loading') this.stop();
      else if (state === 'paused') this.resume();
      else this.pause();
    },

    /** The held items after the current one, in play order. */
    upNext() {
      return index >= 0 ? items.slice(index + 1) : [];
    },

    /** The message after a playback error ("Can't play on this device"), or ''. A track that plays to its end or a new play clears it. */
    notice() {
      return notice;
    },

    /** The current track's rating in whole stars, 0 to 5; 0 when unrated or when nothing plays. */
    stars() {
      return index >= 0 ? Math.round((items[index].userRating || 0) / 2) : 0;
    },

    /**
     * Rates the current track `stars` stars (1 to 5); the server stores two points per star. The track shows the new
     * rating at once; a refused rating puts the old one back and rejects.
     * @param {number} stars
     */
    async rate(stars) {
      if (index < 0) return;
      const key = items[index].ratingKey;
      const before = ratings.has(key) ? ratings.get(key) : items[index].userRating;
      const value = stars * 2;
      setRating(key, value);
      try {
        await getServer().rate(key, value);
      } catch (e) {
        // Put the old rating back, unless a later rating replaced this one.
        if (ratings.get(key) === value) setRating(key, before);
        throw e;
      }
    },

    /** @returns {'off' | 'all' | 'one'} */
    repeat() {
      return repeat;
    },

    /** Repeat goes off, all, one, then off again. Repeat-one replays the current track; repeat-all plays the queue again after its last item. */
    cycleRepeat() {
      repeat = repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off';
      changed();
    },

    /** True for a station queue: it has no end, and Shuffle and Repeat do not apply. */
    continuous() {
      return continuous;
    },

    /** True while the server holds the queue in a shuffled order. */
    shuffled() {
      return shuffled;
    },

    /**
     * Shuffles the queue on the server, or puts it back in order. The current track plays on; Up next shows the new order.
     * The server keeps the current item selected, because each timeline report names it.
     */
    toggleShuffle() {
      if (index < 0) return Promise.resolve();
      if (reordering) return reordering; // a second press before the answer changes nothing
      const gen = generation;
      // The user's server answers 404 to shuffle and unshuffle on an album queue (2026-11-29), while an artist queue
      // shuffles. Then a new queue from the same source starts at the playing track, shuffled or not (probe.md row 6).
      // The track starts again from its beginning.
      const rebuild = e => {
        const from = source;
        if (gen !== generation || !(e && e.status === 404) || !from || !from.item.ratingKey || index < 0) throw e;
        return this.play({ kind: from.kind, item: from.item, track: { key: items[index].key }, shuffle: !shuffled });
      };
      // The answer's items are a window around the server's selection, which can lag the item that plays. So the
      // session reads the window around the item that plays when the answer lands.
      const run = getServer()
        .changePlayQueue(queueId, shuffled ? 'unshuffle' : 'shuffle')
        .then(mc => {
          if (gen !== generation) return undefined;
          shuffled = !!mc.playQueueShuffled;
          order++;
          atEnd = false;
          changed();
          return refill().then(() => {
            // The read failed or missed the current item: hold the answer's window when it has the current item.
            if (gen !== generation || heldOrder === order || index < 0) return;
            const currentId = items[index].playQueueItemID;
            if (!(mc.Metadata || []).some(it => it.playQueueItemID === currentId)) return;
            hold(mc.Metadata, mc.playQueueSelectedItemID, POST_WINDOW, currentId);
            heldOrder = order;
            changed();
          });
        }, rebuild);
      const done = () => {
        if (reordering === run) reordering = null;
      };
      reordering = run;
      run.then(done, done);
      return run;
    },

    /** The album, artist or playlist the queue was made from, or null before the first play. */
    source() {
      return source;
    },

    /** Stops playback and removes the stored queue: it belongs to the user who leaves. */
    clear() {
      store.set(STORE_KEY, undefined); // first, so the listeners that stop() tells see no stored queue
      this.leave();
    },

    /**
     * Calls `fn` when the current item changes, playback pauses or resumes, playback stops, or a window read changes the held items.
     * @param {() => void} fn
     * @returns {() => void} Unsubscribes.
     */
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    /** The album ratingKey (`parentRatingKey`) of the current track while it plays or pauses; null when nothing plays. */
    currentAlbumKey() {
      return index >= 0 ? items[index].parentRatingKey || null : null;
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
  leave: () => {
    if (active) active.leave();
  },
  /** @param {() => void} fn */
  onChange: fn => (active ? active.onChange(fn) : () => {}),
  current: () => (active ? active.current() : null),
  currentAlbumKey: () => (active ? active.currentAlbumKey() : null),
  next: () => (active ? active.next() : Promise.resolve()),
  previous: () => {
    if (active) active.previous();
  },
  jump: itemId => {
    if (active) active.jump(itemId);
  },
  pause: () => {
    if (active) active.pause();
  },
  resume: () => {
    if (active) active.resume();
  },
  seek: ms => {
    if (active) active.seek(ms);
  },
  time: () => (active ? active.time() : 0),
  duration: () => (active ? active.duration() : 0),
  state: () => (active ? active.state() : 'stopped'),
  isSource: (kind, key) => (active ? active.isSource(kind, key) : false),
  isPlayingSource: (kind, key) => (active ? active.isPlayingSource(kind, key) : false),
  toggle: () => {
    if (active) active.toggle();
  },
  upNext: () => (active ? active.upNext() : []),
  source: () => (active ? active.source() : null),
  resumable: () => (active ? active.resumable() : null),
  notice: () => (active ? active.notice() : ''),
  continuous: () => (active ? active.continuous() : false),
  resumeStored: () => (active ? active.resumeStored() : Promise.resolve()),
  shuffled: () => (active ? active.shuffled() : false),
  toggleShuffle: () => (active ? active.toggleShuffle() : Promise.resolve()),
  repeat: () => (active ? active.repeat() : 'off'),
  stars: () => (active ? active.stars() : 0),
  rate: stars => (active ? active.rate(stars) : Promise.resolve()),
  cycleRepeat: () => {
    if (active) active.cycleRepeat();
  },
};
