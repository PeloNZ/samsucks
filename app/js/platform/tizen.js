// Thin wrapper over the Tizen / Samsung web APIs, with desktop-browser fallbacks
// so the UI can also be developed in Chrome.
import { warn } from '../util/log.js';

/** True on a Samsung TV. Read at call time so importing this module needs no `window`. */
export function isTizen() {
  return typeof window !== 'undefined' && typeof window.tizen !== 'undefined';
}

// keyCode → action. Desktop keys mirror the remote for development in a browser.
const KEYMAP = {
  37: 'left',
  38: 'up',
  39: 'right',
  40: 'down',
  13: 'enter',
  10009: 'back',
  8: 'back',
  27: 'back',
  10252: 'playpause',
  32: 'playpause',
  415: 'play',
  19: 'pause',
  413: 'stop',
  417: 'ff',
  412: 'rw',
  10232: 'prevtrack',
  10233: 'nexttrack',
  66: 'prevtrack',
  78: 'nexttrack',
  427: 'pageup',
  428: 'pagedown',
  33: 'pageup',
  34: 'pagedown',
  403: 'red',
  404: 'green',
  405: 'yellow',
  406: 'blue',
  457: 'info',
  10073: 'info',
  80: 'play',
  85: 'pause',
  83: 'stop',
  70: 'ff',
  82: 'rw',
  49: 'red',
  50: 'green',
  51: 'yellow',
  52: 'blue',
  73: 'info',
};

// Number keys: top row (48-57), numpad (96-105) and the TV remote (48-57).
const DIGITMAP = {};
for (let d = 0; d <= 9; d++) {
  DIGITMAP[48 + d] = 'digit' + d;
  DIGITMAP[96 + d] = 'digit' + d;
}

/**
 * Actions for a key, in the order to offer them. A digit key gives its digit
 * action first, then its colour action (desktop 1-4) when it has one.
 * A key pressed with Cmd or Ctrl is a browser shortcut, not a remote key.
 * @param {{ keyCode: number, metaKey?: boolean, ctrlKey?: boolean }} e
 * @returns {string[]}
 */
export function actionsFor(e) {
  if (e.metaKey || e.ctrlKey) return [];
  return [DIGITMAP[e.keyCode], KEYMAP[e.keyCode]].filter(Boolean);
}

/**
 * Maps the extra keys' codes to their actions, then registers every key the TV supports with one registerKeyBatch call.
 * @param {{ name: string, code: number, action: string }[]} [extra]
 */
export function registerKeys(extra = []) {
  for (const k of extra) KEYMAP[k.code] = k.action;
  if (!isTizen()) return;
  // Back, the arrows, Enter and Exit always reach the app and cannot be registered. Volume keys stay with the TV.
  const keys = [
    'MediaPlayPause',
    'MediaPlay',
    'MediaPause',
    'MediaStop',
    'MediaFastForward',
    'MediaRewind',
    'ChannelUp',
    'ChannelDown',
    'MediaTrackNext',
    'MediaTrackPrevious',
    'ColorF0Red',
    'ColorF1Green',
    'ColorF2Yellow',
    'ColorF3Blue',
    'Info',
    ...'0123456789',
    ...extra.map(k => k.name),
  ];
  try {
    const supported = tizen.tvinputdevice.getSupportedKeys().map(k => k.name);
    const names = keys.filter(k => supported.indexOf(k) >= 0);
    tizen.tvinputdevice.registerKeyBatch(
      names,
      () => {},
      e => warn('registerKeyBatch failed', e && e.name),
    );
  } catch (/** @type {any} */ e) {
    warn('registerKeyBatch failed', e && e.name);
  }
}

export function exitApp() {
  try {
    tizen.application.getCurrentApplication().exit();
  } catch (e) {
    window.close();
  }
}

export function deviceInfo() {
  let model = 'Browser';
  let name = 'SamSUCKS';
  try {
    model = webapis.productinfo.getRealModel() || webapis.productinfo.getModel();
  } catch (e) {}
  try {
    name = 'Samsung ' + (webapis.productinfo.getModel() || 'TV');
  } catch (e) {}
  // PMS has a built-in "Tizen" profile (the official app) that rejects our
  // transcode requests with 400; "Samsung" gets the generic profile plus our
  // own X-Plex-Client-Profile-Extra.
  return { model, name, platform: isTizen() ? 'Samsung' : 'Web' };
}

export function supports4K() {
  try {
    return webapis.productinfo.isUdPanelSupported();
  } catch (e) {
    return false;
  }
}

// Keep the screen saver from kicking in during playback.
export function setScreenSaver(on) {
  try {
    webapis.appcommon.setScreenSaver(
      on ? webapis.appcommon.AppCommonScreenSaverState.SCREEN_SAVER_ON : webapis.appcommon.AppCommonScreenSaverState.SCREEN_SAVER_OFF,
    );
  } catch (e) {}
}
