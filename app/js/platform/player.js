// Video backend: Samsung AVPlay (hardware decode, plays straight to the video
// plane under the web layer) on the TV, <video> in a desktop browser.
//
// listener: { onTime(ms), onBuffering(bool), onEnd(), onError(msg), onSubtitle(text, durationMs) }

function avplayBackend(container, listener) {
  const av = webapis.avplay;
  const obj = document.createElement('object');
  obj.type = 'application/avplayer';
  obj.className = 'av-object';
  container.appendChild(obj);
  let opened = false;

  const api = {
    open(url, { uhd = false } = {}) {
      api.close();
      av.open(url);
      opened = true;
      av.setDisplayRect(0, 0, 1920, 1080);
      av.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX');
      if (uhd) {
        try {
          av.setStreamingProperty('SET_MODE_4K', 'TRUE');
        } catch (e) {
          /* not a UHD panel */
        }
      }
      av.setListener({
        onbufferingstart: () => listener.onBuffering(true),
        onbufferingprogress: () => {},
        onbufferingcomplete: () => listener.onBuffering(false),
        oncurrentplaytime: ms => listener.onTime(ms),
        onstreamcompleted: () => listener.onEnd(),
        onerror: e => listener.onError(String(e)),
        onevent: () => {},
        onsubtitlechange: (duration, text) => listener.onSubtitle(text, Number(duration)),
        ondrmevent: () => {},
      });
    },
    prepare() {
      return new Promise((resolve, reject) => av.prepareAsync(resolve, e => reject(new Error(String((e && e.name) || e)))));
    },
    play() {
      av.play();
    },
    pause() {
      av.pause();
    },
    seek(ms) {
      return new Promise((resolve, reject) =>
        av.seekTo(Math.max(0, Math.floor(ms)), resolve, e => reject(new Error(String((e && e.name) || e)))),
      );
    },
    time() {
      try {
        return av.getCurrentTime();
      } catch (e) {
        return 0;
      }
    },
    state() {
      try {
        return av.getState();
      } catch (e) {
        return 'NONE';
      }
    },
    tracks() {
      let info = [];
      try {
        info = av.getTotalTrackInfo() || [];
      } catch (e) {}
      return {
        audio: info.filter(t => t.type === 'AUDIO').map(t => t.index),
        text: info.filter(t => t.type === 'TEXT').map(t => t.index),
      };
    },
    selectAudio(avIndex) {
      try {
        av.setSelectTrack('AUDIO', avIndex);
        return true;
      } catch (e) {
        return false;
      }
    },
    selectText(avIndex) {
      try {
        if (avIndex == null) {
          av.setSilentSubtitle(true);
          return true;
        }
        av.setSelectTrack('TEXT', avIndex);
        av.setSilentSubtitle(false);
        return true;
      } catch (e) {
        return false;
      }
    },
    suspend() {
      try {
        av.suspend();
      } catch (e) {}
    },
    restore() {
      try {
        av.restore();
      } catch (e) {}
    },
    close() {
      if (!opened) return;
      opened = false;
      try {
        av.stop();
      } catch (e) {}
      try {
        av.close();
      } catch (e) {}
    },
    destroy() {
      api.close();
      if (obj.parentNode) obj.parentNode.removeChild(obj);
    },
  };
  return api;
}

function videoBackend(container, listener) {
  const v = document.createElement('video');
  v.className = 'av-object';
  container.appendChild(v);
  v.addEventListener('timeupdate', () => listener.onTime(v.currentTime * 1000));
  v.addEventListener('waiting', () => listener.onBuffering(true));
  v.addEventListener('playing', () => listener.onBuffering(false));
  v.addEventListener('ended', () => listener.onEnd());
  v.addEventListener('error', () => listener.onError('video error ' + (v.error && v.error.code)));
  return {
    open(url) {
      v.src = url;
    },
    prepare() {
      return new Promise((resolve, reject) => {
        v.addEventListener('loadedmetadata', resolve, { once: true });
        v.addEventListener('error', () => reject(new Error('load failed')), { once: true });
        v.load();
      });
    },
    play() {
      v.play();
    },
    pause() {
      v.pause();
    },
    seek(ms) {
      v.currentTime = ms / 1000;
      return Promise.resolve();
    },
    time() {
      return v.currentTime * 1000;
    },
    state() {
      return v.paused ? 'PAUSED' : 'PLAYING';
    },
    tracks() {
      return { audio: [], text: [] };
    },
    selectAudio() {
      return false;
    },
    selectText() {
      return false;
    },
    suspend() {},
    restore() {},
    close() {
      v.removeAttribute('src');
      v.load();
    },
    destroy() {
      v.removeAttribute('src');
      if (v.parentNode) v.parentNode.removeChild(v);
    },
  };
}

// Music on the TV: audio-only AVPlay. No display rect and no <object>: nothing is drawn.
function avplayAudio(listener) {
  const av = webapis.avplay;
  let opened = false;
  let current = '';
  let ready = false; // prepared: pause, play, seek and the clock are valid
  let paused = false; // a pause the prepare answer must keep
  let generation = 0; // each open and stop ends the answers due to the open before it
  const api = {
    open(url) {
      api.stop();
      current = url;
      ready = false;
      paused = false;
      const gen = ++generation;
      try {
        av.open(url);
        opened = true;
        av.setListener({
          // An event for an earlier open or after a stop is about a track the session has left.
          onstreamcompleted: () => gen === generation && listener.onEnd(),
          onerror: e => gen === generation && listener.onError('avplay ' + e),
        });
        av.prepareAsync(
          () => {
            if (gen !== generation) return;
            ready = true;
            if (!paused) av.play();
          },
          e => gen === generation && listener.onError('avplay prepare ' + ((e && e.name) || e)),
        );
      } catch (/** @type {any} */ e) {
        // AVPlay throws a WebAPIException for a bad URL or state.
        listener.onError('avplay open ' + ((e && e.name) || e));
      }
    },
    // seekTo() cannot reach 0 (FLAC lands at 287 ms, ALAC at 650 ms), so a restart reopens the track.
    restart() {
      if (opened) api.open(current);
    },
    pause() {
      if (!opened) return;
      paused = true;
      if (ready) {
        try {
          av.pause();
        } catch (e) {}
      }
    },
    resume() {
      if (!opened) return;
      paused = false;
      if (ready) {
        try {
          av.play();
        } catch (e) {}
      }
    },
    seek(ms) {
      if (!ready) return;
      try {
        av.seekTo(Math.max(0, Math.floor(ms)));
      } catch (e) {}
    },
    time() {
      if (!ready) return 0;
      try {
        return av.getCurrentTime();
      } catch (e) {
        return 0;
      }
    },
    // Only while music holds AVPlay: after a stop, a video may own it.
    stop() {
      generation++;
      ready = false;
      paused = false;
      if (!opened) return;
      opened = false;
      try {
        av.stop();
      } catch (e) {}
      try {
        av.close();
      } catch (e) {}
    },
  };
  return api;
}

/**
 * Music player: audio-only AVPlay on the TV, one `<audio>` element (not in the DOM) elsewhere.
 * @param {import('../music/session.js').AudioListener} listener
 * @returns {import('../music/session.js').AudioPlayer}
 */
export function createAudioPlayer(listener) {
  if (typeof webapis !== 'undefined' && webapis.avplay) return avplayAudio(listener);
  const a = document.createElement('audio');
  let retries = 0;
  a.addEventListener('ended', () => listener.onEnd());
  a.addEventListener('error', () => {
    if (!a.getAttribute('src')) return;
    // PMS can close a part response early when a skip aborts the one before it, and Chrome fails the new track with
    // error 4. One load of the same URL answers. Only a track that has not begun to load is loaded again: a retry
    // later would restart it from 0.
    if (retries > 0 && a.readyState === 0) {
      retries--;
      a.load();
      start();
      return;
    }
    listener.onError('audio error ' + (a.error && a.error.code));
  });
  const start = () => {
    const started = a.play(); // a Promise since Chromium 50
    // A stop or a new open aborts the pending play: not a failure. A source that cannot load rejects with
    // NotSupportedError and fires the error event too, which reports it.
    if (started && started.catch) {
      started.catch(e => e.name !== 'AbortError' && e.name !== 'NotSupportedError' && listener.onError('audio play ' + e.name));
    }
  };
  return {
    open(url) {
      retries = 1;
      a.src = url;
      start();
    },
    restart() {
      if (!a.getAttribute('src')) return;
      a.currentTime = 0;
      start();
    },
    pause() {
      a.pause();
    },
    resume() {
      if (a.getAttribute('src')) start();
    },
    seek(ms) {
      if (a.getAttribute('src')) a.currentTime = ms / 1000;
    },
    time() {
      return a.currentTime * 1000;
    },
    stop() {
      a.pause();
      a.removeAttribute('src');
      a.load(); // releases the media
    },
  };
}

export function createPlayer(container, listener) {
  if (typeof webapis !== 'undefined' && webapis.avplay) return avplayBackend(container, listener);
  return videoBackend(container, listener);
}
