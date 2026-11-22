// plex.tv sign-in (PIN / plex.tv/link) and server discovery.
import { request, clientId, PRODUCT, query } from './client.js';
import { log, warn } from '../util/log.js';
import { rootAttributes } from './xml.js';

const TV = 'https://plex.tv/api/v2';
// The v2 switch route answers 404; only v1 switches users, and it answers XML.
const TV_V1 = 'https://plex.tv/api/home';

export async function createPin() {
  // Non-strong PINs are the 4-character codes plex.tv/link accepts.
  return request(TV + '/pins', { method: 'POST', params: { strong: 'false' } });
}

export async function checkPin(id) {
  const pin = await request(TV + '/pins/' + id);
  return pin.authToken || null;
}

// Link that signs this device in from a phone, encoded in the login QR code.
export function authAppUrl(code) {
  return (
    'https://app.plex.tv/auth#?' +
    query({
      clientID: clientId(),
      code,
      'context[device][product]': PRODUCT,
    })
  );
}

export async function getUser(token) {
  return request(TV + '/user', { token });
}

/**
 * The Home users of the account, as plain objects. The `pin` hash is never copied.
 * @param {string} token  the account token
 * @returns {Promise<{id: number, title: string, thumb: string, restricted: boolean, protected: boolean}[]>}
 */
export async function homeUsers(token) {
  const home = await request(TV + '/home/users', { token });
  return (home.users || []).map(u => ({
    id: u.id,
    title: u.title,
    thumb: u.thumb,
    restricted: !!u.restricted,
    protected: !!u.protected,
  }));
}

/**
 * Switches to a Home user and returns that user's plex.tv token. The caller passes the account token.
 * @param {number} id
 * @param {string | undefined} pin  sent in the query string when present
 * @param {string} token  the account token
 * @returns {Promise<string>}
 */
export async function switchUser(id, pin, token) {
  const res = await request(TV_V1 + '/users/' + id + '/switch', { method: 'POST', token, params: { pin }, raw: true });
  const root = rootAttributes(await res.text());
  if (!root || !root.authenticationToken) throw new Error('plex.tv sent no user token');
  return root.authenticationToken;
}

export async function getServers(token) {
  const resources = await request(TV + '/resources', {
    token,
    params: { includeHttps: 1, includeRelay: 1, includeIPv6: 0 },
  });
  return resources.filter(r => (r.provides || '').indexOf('server') !== -1);
}

function probe(uri, token, timeout) {
  const started = Date.now();
  return request(uri + '/identity', { token, timeout }).then(() => ({ uri, ms: Date.now() - started }));
}

// Plain HTTP on the LAN is the fastest path on a TV CPU (no TLS), so try that
// first, then the plex.direct HTTPS URLs, then remote, then relay.
export function candidateUris(resource) {
  const conns = resource.connections || [];
  const local = conns.filter(c => c.local && !c.relay);
  const remote = conns.filter(c => !c.local && !c.relay);
  const relay = conns.filter(c => c.relay);
  const tiers = [];
  if (resource.httpsRequired !== true) {
    tiers.push(local.map(c => 'http://' + c.address + ':' + c.port));
  }
  tiers.push(local.map(c => c.uri));
  tiers.push(remote.map(c => c.uri));
  tiers.push(relay.map(c => c.uri));
  return tiers.filter(t => t.length);
}

function firstSuccess(promises) {
  return new Promise((resolve, reject) => {
    let pending = promises.length;
    if (!pending) reject(new Error('no candidates'));
    promises.forEach(p =>
      p.then(resolve, () => {
        if (--pending === 0) reject(new Error('all failed'));
      }),
    );
  });
}

export async function connect(resource) {
  const token = resource.accessToken;
  for (const tier of candidateUris(resource)) {
    try {
      const hit = await firstSuccess(tier.map(uri => probe(uri, token, 4000)));
      log('connected to', resource.name, 'via', hit.uri, hit.ms + 'ms');
      return hit.uri;
    } catch (e) {
      warn('connection tier failed', tier.join(', '));
    }
  }
  throw new Error('Could not reach ' + resource.name);
}
