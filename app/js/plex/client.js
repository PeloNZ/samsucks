// Shared request plumbing for plex.tv and Plex Media Server.
import { uuid } from '../util/format.js';

export const PRODUCT = 'SamSUCKS';

/** @typedef {{ platform: string, model: string, name: string }} DeviceInfo */
/** @typedef {{ get: (key: string, fallback?: any) => any, set: (key: string, value: any) => void }} Store */

/** @type {string | null} */
let id = null;
/** @type {DeviceInfo | null} */
let device = null;

/**
 * Reads the client ID from the store, or makes and saves one. Call once at boot, before any request.
 * @param {{ store: Store, device: DeviceInfo }} deps
 */
export function initClient({ store, device: info }) {
  id = store.get('clientId');
  if (!id) {
    id = uuid();
    store.set('clientId', id);
  }
  device = info;
}

export function clientId() {
  if (id === null) throw new Error('client not initialised');
  return id;
}

// Identity params, also needed as query params on URLs we hand to AVPlay
// (which can't send headers).
export function identity() {
  if (device === null) throw new Error('client not initialised');
  return {
    'X-Plex-Product': PRODUCT,
    'X-Plex-Version': __VERSION__,
    'X-Plex-Client-Identifier': clientId(),
    'X-Plex-Platform': device.platform,
    'X-Plex-Platform-Version': '6.5',
    'X-Plex-Device': device.model,
    'X-Plex-Device-Name': device.name,
    'X-Plex-Model': device.model,
  };
}

export function query(params) {
  const parts = [];
  for (const k in params) {
    const v = params[k];
    if (v === undefined || v === null || v === '') continue;
    parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
  }
  return parts.join('&');
}

export function withQuery(url, params) {
  const q = query(params);
  if (!q) return url;
  return url + (url.indexOf('?') === -1 ? '?' : '&') + q;
}

export class HttpError extends Error {
  constructor(status, url) {
    super('HTTP ' + status + ' from ' + url.split('?')[0].replace(/^https?:\/\/[^/]+/, ''));
    this.status = status;
  }
}

/**
 * @typedef {object} RequestOptions
 * @property {string} [method]
 * @property {string} [token]
 * @property {Record<string, any>} [params]
 * @property {number} [timeout] Milliseconds.
 * @property {any} [body]
 * @property {boolean} [raw] Return the Response, not parsed JSON.
 */

/**
 * @param {string} url
 * @param {RequestOptions} [options]
 */
export async function request(url, { method = 'GET', token, params, timeout = 15000, body, raw } = {}) {
  const headers = Object.assign({ Accept: 'application/json' }, identity());
  if (token) headers['X-Plex-Token'] = token;
  // Chromium 56 has no AbortController; the typeof check skips the timeout there.
  // eslint-disable-next-line compat/compat
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeout) : 0;
  const full = withQuery(url, params);
  try {
    const res = await fetch(full, { method, headers, body, signal: ctrl ? ctrl.signal : undefined });
    if (!res.ok) throw new HttpError(res.status, full);
    if (raw) return res;
    const text = await res.text();
    return text ? JSON.parse(text) : {};
  } finally {
    clearTimeout(timer);
  }
}
