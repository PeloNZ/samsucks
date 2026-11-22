// Playback view: OSD, seek preview, track panel, up-next countdown and key handling.
// The playback session (playback/session.js) decides direct play or HLS and drives the
// player. Seeking previews locally and only commits once the user stops pressing,
// because AVPlay seeks are slow.
import { h, setText, setTransform, toggleClass } from '../util/dom.js';
import { createPlayer } from '../platform/player.js';
import { setScreenSaver, supports4K } from '../platform/tizen.js';
import { session } from '../session.js';
import { clock, episodeLabel, uuid } from '../util/format.js';
import * as icons from '../ui/icons.js';
import * as router from '../router.js';
import { deviceCapabilities } from '../platform/capabilities.js';
import { createPlayback } from '../playback/session.js';

const OSD_HIDE_MS = 4000;
const SEEK_COMMIT_MS = 900;

function subtitleLabel(s) {
  const title = s.displayTitle && s.displayTitle !== 'Unknown' ? s.displayTitle : s.language || '';
  const kind = (s.codec || '').toUpperCase() + (s.key ? ' · external' : '');
  return title ? title + (s.key ? ' · external' : '') : kind || 'Subtitle';
}

export function PlayerScreen(initial, { offset = null } = {}) {
  const el = h('div', 'screen player');
  const stage = h('div', 'player-stage', el);
  const subs = h('div', 'subs', el);
  const spinner = h('div', 'spinner', el);
  const pauseBig = h('div', 'pause-big', el);
  pauseBig.innerHTML = icons.pause;

  const osd = h('div', 'osd', el);
  const osdTop = h('div', 'osd-top', osd);
  const osdTitle = h('div', 'osd-title', osdTop);
  const osdSub = h('div', 'osd-sub', osdTop);
  const osdBottom = h('div', 'osd-bottom', osd);
  const bar = h('div', 'osd-bar', osdBottom);
  const barFill = h('div', 'osd-fill', bar);
  const knob = h('div', 'osd-knob', bar);
  const seekLabel = h('div', 'osd-seek', knob);
  const times = h('div', 'osd-times', osdBottom);
  const tNow = h('span', 'osd-now', times);
  const tInfo = h('span', 'osd-info', times);
  const tLeft = h('span', 'osd-left', times);
  const hintEl = h('div', 'osd-hint', osdBottom);
  hintEl.innerHTML = '▼ Audio &amp; subtitles';

  const panel = h('div', 'tracks hidden', el);
  const upnext = h('div', 'upnext hidden', el);
  const errorEl = h('div', 'player-error hidden', el);

  let item = initial;
  let begun = false;
  let alive = true;
  let seekTarget = null;
  let seekCount = 0;
  let lastSeekAt = 0;
  let seekTimer = 0;
  let osdTimer = 0;
  let lastText = 0;
  let upnextTimer = 0;
  let nextItem = null;

  const playback = createPlayback(
    {
      server: session.server,
      createPlayer: listener => createPlayer(stage, listener),
      caps: deviceCapabilities(),
      timers: {
        now: () => Date.now(),
        setTimeout: (fn, ms) => setTimeout(fn, ms),
        clearTimeout: id => clearTimeout(id),
        setInterval: (fn, ms) => setInterval(fn, ms),
        clearInterval: id => clearInterval(id),
      },
      id: uuid(),
      muteTimeline: () => __DEV__ && !!(window.__ss && window.__ss.muteTimeline),
      supports4K,
    },
    {
      onLoaded(s) {
        item = s.item;
        renderTitles();
        renderProgress(s.position);
        showOsd();
      },
      onTime(position) {
        if (seekTarget == null) renderProgress(position);
      },
      onBuffering(on) {
        toggleClass(spinner, 'on', on);
      },
      onPause(paused) {
        toggleClass(el, 'paused', paused);
        showOsd(paused);
      },
      onSubtitle(text) {
        setText(subs, text);
      },
      onEnded() {
        finished();
      },
      onError(message) {
        toggleClass(spinner, 'on', false);
        errorEl.classList.remove('hidden');
        setText(errorEl, 'Playback failed: ' + message);
      },
    },
  );
  const state = playback.state;

  // --- OSD --------------------------------------------------------------

  function renderProgress(ms) {
    const duration = state.duration;
    const p = duration ? Math.max(0, Math.min(1, ms / duration)) : 0;
    setTransform(barFill, 'scaleX(' + p.toFixed(4) + ')');
    setTransform(knob, 'translateX(' + Math.round(p * 1728) + 'px)');
    const now = Date.now();
    if (now - lastText > 900 || seekTarget != null) {
      lastText = now;
      setText(tNow, clock(ms));
      setText(tLeft, '−' + clock(duration - ms));
      const ends = new Date(now + (duration - ms));
      let hh = ends.getHours();
      const ampm = hh >= 12 ? 'PM' : 'AM';
      hh = hh % 12 || 12;
      const mm = ends.getMinutes();
      setText(tInfo, 'Ends at ' + hh + ':' + (mm < 10 ? '0' : '') + mm + ' ' + ampm);
    }
  }

  function showOsd(sticky) {
    toggleClass(el, 'osd-on', true);
    clearTimeout(osdTimer);
    if (!sticky && !state.paused) osdTimer = setTimeout(() => toggleClass(el, 'osd-on', false), OSD_HIDE_MS);
  }

  function hideOsd() {
    clearTimeout(osdTimer);
    toggleClass(el, 'osd-on', false);
  }

  function renderTitles() {
    if (item.type === 'episode') {
      setText(osdTitle, item.grandparentTitle);
      setText(osdSub, episodeLabel(item) + '   ' + item.title);
    } else {
      setText(osdTitle, item.title);
      setText(osdSub, item.year || '');
    }
  }

  // --- Controls ---------------------------------------------------------

  function seekBy(dir) {
    if (!state.started) return;
    const now = Date.now();
    seekCount = now - lastSeekAt < 700 ? seekCount + 1 : 0;
    lastSeekAt = now;
    const step = seekCount < 3 ? 10000 : seekCount < 8 ? 30000 : seekCount < 16 ? 60000 : 180000;
    const from = seekTarget == null ? state.position : seekTarget;
    seekTarget = Math.max(0, Math.min(state.duration - 3000, from + dir * step));
    toggleClass(el, 'seeking', true);
    setText(seekLabel, clock(seekTarget));
    renderProgress(seekTarget);
    showOsd(true);
    clearTimeout(seekTimer);
    seekTimer = setTimeout(commitSeek, SEEK_COMMIT_MS);
  }

  function commitSeek() {
    clearTimeout(seekTimer);
    if (seekTarget == null) return;
    const target = seekTarget;
    seekTarget = null;
    toggleClass(el, 'seeking', false);
    showOsd();
    playback.seek(target);
  }

  // --- Audio / subtitle picker ------------------------------------------

  let panelCol = 0;
  let panelIndex = [0, 0];
  let panelLists = [[], []];

  function openPanel() {
    panelLists = [
      state.audioStreams.map(s => ({ label: s.displayTitle || s.language || 'Track', stream: s, on: s === state.audioStream })),
      [{ label: 'Off', stream: null, on: !state.subStream }].concat(
        state.subtitleStreams.map(s => ({ label: subtitleLabel(s), stream: s, on: s === state.subStream })),
      ),
    ];
    panelIndex = panelLists.map(l =>
      Math.max(
        0,
        l.findIndex(x => x.on),
      ),
    );
    panelCol = 0;
    renderPanel();
    panel.classList.remove('hidden');
    hideOsd();
  }

  function renderPanel() {
    panel.innerHTML = '';
    ['Audio', 'Subtitles'].forEach((name, c) => {
      const col = h('div', 'tracks-col', panel);
      const head = h('div', 'tracks-head', col);
      head.innerHTML = c === 0 ? icons.audio : icons.subtitles;
      h('span', '', head).textContent = name;
      panelLists[c].forEach((opt, i) => {
        const row = h('div', 'tracks-opt', col);
        row.textContent = opt.label;
        toggleClass(row, 'on', opt.on);
        toggleClass(row, 'focus', c === panelCol && i === panelIndex[c]);
      });
    });
  }

  function panelKey(action) {
    if (action === 'back' || (action === 'up' && panelIndex[panelCol] === 0)) {
      panel.classList.add('hidden');
      return true;
    }
    if (action === 'left' || action === 'right') panelCol = action === 'left' ? 0 : 1;
    if (action === 'up') panelIndex[panelCol]--;
    if (action === 'down') panelIndex[panelCol] = Math.min(panelLists[panelCol].length - 1, panelIndex[panelCol] + 1);
    if (action === 'enter') {
      const opt = panelLists[panelCol][panelIndex[panelCol]];
      if (opt) {
        panel.classList.add('hidden');
        playback.choose(panelCol === 0 ? { audio: opt.stream } : { subtitle: opt.stream });
      }
      return true;
    }
    renderPanel();
    return true;
  }

  // --- Ending -----------------------------------------------------------

  async function finished() {
    if (item.type !== 'episode') {
      exit();
      return;
    }
    try {
      nextItem = await playback.next();
    } catch (e) {
      nextItem = null;
    }
    if (!alive) return;
    if (!nextItem) {
      exit();
      return;
    }
    let left = 10;
    upnext.classList.remove('hidden');
    const render = () => {
      upnext.innerHTML = '';
      h('div', 'upnext-label', upnext).textContent = 'Up next in ' + left;
      h('div', 'upnext-title', upnext).textContent = episodeLabel(nextItem) + '   ' + nextItem.title;
      h('div', 'upnext-hint', upnext).textContent = 'OK to play now · Back to stop';
    };
    render();
    upnextTimer = setInterval(() => {
      left--;
      if (left <= 0) playNext();
      else render();
    }, 1000);
  }

  function playNext() {
    clearInterval(upnextTimer);
    router.replace(PlayerScreen(nextItem, { offset: 0 }));
  }

  function exit() {
    router.back();
  }

  function teardown() {
    if (!alive) return;
    alive = false;
    [seekTimer, osdTimer].forEach(clearTimeout);
    clearInterval(upnextTimer);
    playback.destroy();
    document.documentElement.classList.remove('playing');
    setScreenSaver(true);
    document.removeEventListener('visibilitychange', onVisibility);
  }

  function onVisibility() {
    if (document.hidden) playback.suspend();
    else playback.resume();
  }

  return {
    el,
    name: 'player',
    onShow() {
      document.documentElement.classList.add('playing');
      setScreenSaver(false);
      document.addEventListener('visibilitychange', onVisibility);
      renderTitles();
      if (!begun) {
        begun = true;
        playback.start(initial, { offset });
      }
    },
    onKey(action) {
      if (!upnext.classList.contains('hidden')) {
        if (action === 'enter') {
          playNext();
          return true;
        }
        if (action === 'back' || action === 'stop') {
          exit();
          return true;
        }
        return true;
      }
      if (!panel.classList.contains('hidden')) return panelKey(action);
      switch (action) {
        case 'enter':
          if (seekTarget != null) commitSeek();
          else if (el.classList.contains('osd-on') || state.paused) playback.togglePause();
          else showOsd();
          return true;
        case 'playpause':
          if (seekTarget != null) commitSeek();
          else playback.togglePause();
          return true;
        case 'play':
          if (state.paused) playback.togglePause();
          return true;
        case 'pause':
          if (!state.paused) playback.togglePause();
          return true;
        case 'left':
        case 'rw':
          seekBy(-1);
          return true;
        case 'right':
        case 'ff':
          seekBy(1);
          return true;
        case 'up':
        case 'info':
          showOsd();
          return true;
        case 'down':
          if (state.item) openPanel();
          return true;
        case 'stop':
          exit();
          return true;
        case 'back':
          if (seekTarget != null) {
            seekTarget = null;
            toggleClass(el, 'seeking', false);
            renderProgress(state.position);
            showOsd();
            return true;
          }
          if (el.classList.contains('osd-on') && !state.paused) {
            hideOsd();
            return true;
          }
          exit();
          return true;
      }
      return true;
    },
    onHide() {},
    destroy: teardown,
  };
}
