// Sign-in and connection: sign-in code, server pick, connect, reconnect and boot restore.
// Only this module writes `session`, except `signOut` in session.js, which clears it.
import { music } from './music/session.js';
import * as plexAuth from './plex/auth.js';
import * as plexStore from './util/store.js';
import { Server } from './plex/server.js';
import { session } from './session.js';
import { error, log } from './util/log.js';
import { realTimers } from './util/timers.js';

/**
 * @typedef {{kind: 'code', code: string, qrUrl: string}
 *   | {kind: 'plex-unreachable'}
 *   | {kind: 'switching', name: string}
 *   | {kind: 'pin-needed'}
 *   | {kind: 'wrong-pin'}
 *   | {kind: 'finding-servers'}
 *   | {kind: 'pick', servers: any[], choose: (resource: any, onStatus: OnStatus) => Flow}
 *   | {kind: 'connecting', name: string}
 *   | {kind: 'no-servers'}
 *   | {kind: 'failed', message: string, route?: 'login' | 'users'}
 *   | {kind: 'done'}} Status
 */
/** @typedef {(status: Status) => void} OnStatus */
/** @typedef {{ cancel(): void }} Flow */
/**
 * @typedef {object} Deps
 * @property {typeof plexAuth} auth  plex/auth.js shape
 * @property {{ get(key: string, fallback?: any): any, set(key: string, value: any): void }} store
 * @property {import('./util/timers.js').Timers} timers
 */

// Where a failed plex.tv call sends the viewer, by the token the call carried. The call's host is
// plex.tv: a Plex Media Server 401 is not routed here (launch.js calls `reconnect` for it).
// 'account': a 401 means the account token is revoked: sign out. A no-Home account has one token, which
// counts as the account token. 'user': a 401 or 403 means the user token is rejected or the user left
// the Plex Home: pick a user again. A 429 is a rate limit and gets no route.
// Sets `e.route` from the failed token kind and returns `e`.
/** @param {'account' | 'user'} kind */
function tagRoute(kind, e) {
  if (kind === 'account' && e.status === 401) e.route = 'login';
  else if (kind === 'user' && (e.status === 401 || e.status === 403)) e.route = 'users';
  return e;
}

const POLL_MS = 2000;
const RETRY_MS = 4000;
const PIN_MARGIN_MS = 5000;

/** @param {Deps} deps */
export function createConnection({ auth, store, timers }) {
  /**
   * A flow reports statuses until it is cancelled or reaches 'failed' or 'done'.
   * @param {OnStatus} onStatus
   */
  function newFlow(onStatus) {
    let alive = true;
    let timer = 0;
    return {
      /** @param {Status} status */
      emit(status) {
        if (!alive) return;
        if (status.kind === 'failed' || status.kind === 'done' || status.kind === 'wrong-pin') alive = false;
        onStatus(status);
      },
      alive: () => alive,
      later(fn, ms) {
        if (!alive) return;
        timers.clearTimeout(timer);
        timer = timers.setTimeout(fn, ms);
      },
      /** @type {Flow} */
      handle: {
        cancel() {
          alive = false;
          timers.clearTimeout(timer);
        },
      },
    };
  }

  function writeUser(token, user) {
    session.token = token;
    session.accountToken = token;
    session.user = { title: user.title || user.username, thumb: user.thumb, uuid: user.uuid };
    store.set('token', token);
    store.set('user', session.user);
  }

  // The saved shape is { uri, token, name, id }: the argument of `new Server`.
  function useServer(saved) {
    session.server = saved ? new Server(saved) : null;
  }

  // A thrown error ends the flow with 'failed'. Nothing retries it.
  async function guard(flow, work) {
    try {
      await work();
    } catch (/** @type {any} */ e) {
      error('connection failed', e);
      flow.emit({ kind: 'failed', message: e.message, route: e.route });
    }
  }

  // `ctx.persist` saves the server record; `ctx.activate` writes the rest of the session. Both run
  // only after the connect succeeds and only while the flow is alive.
  /** @typedef {{ persist: boolean, token: 'account' | 'user', activate?: () => void }} Ctx */
  // Saves the server record only when no Home user is active: a user's server token stays in memory.
  const persistNow = () => session.userId === null;
  const accountCtx = () => ({ persist: persistNow(), token: /** @type {const} */ ('account') });

  function saveServer(resource, uri, persist) {
    const saved = { uri, token: resource.accessToken, name: resource.name, id: resource.clientIdentifier };
    useServer(saved);
    if (persist) store.set('server', saved);
  }

  /** @param {Ctx} ctx */
  async function connectResource(flow, resource, ctx) {
    flow.emit({ kind: 'connecting', name: resource.name });
    const uri = await auth.connect(resource);
    if (!flow.alive()) return;
    saveServer(resource, uri, ctx.persist);
    store.set('serverId', resource.clientIdentifier);
    if (ctx.activate) ctx.activate();
    flow.emit({ kind: 'done' });
  }

  /** @param {Ctx} ctx */
  async function findServers(flow, token, ctx) {
    flow.emit({ kind: 'finding-servers' });
    const servers = await auth.getServers(token).catch(e => {
      throw tagRoute(ctx.token, e);
    });
    if (!flow.alive()) return;
    const remembered = servers.find(s => s.clientIdentifier === store.get('serverId'));
    if (!servers.length) flow.emit({ kind: 'no-servers' });
    else if (remembered) await connectResource(flow, remembered, ctx);
    else if (servers.length === 1) await connectResource(flow, servers[0], ctx);
    else {
      // choose() connects with the same context (user, persistence) as the flow that found the servers.
      const choose = (resource, onStatus) => {
        const picked = newFlow(onStatus);
        guard(picked, () => connectResource(picked, resource, ctx));
        return picked.handle;
      };
      flow.emit({ kind: 'pick', servers, choose });
    }
  }

  return {
    /**
     * The Home users, using the account token. Resolves null when the account has no Plex Home.
     * @returns {Promise<{id: number, title: string, thumb: string, restricted: boolean, protected: boolean}[] | null>}
     */
    async listUsers() {
      const users = await auth.homeUsers(session.accountToken).catch(e => {
        throw tagRoute('account', e);
      });
      if (!users.length) {
        store.set('noHome', true);
        return null;
      }
      // A Home account stores no user or server record: the user's token and server stay in memory.
      store.set('noHome', undefined);
      store.set('user', undefined);
      store.set('server', undefined);
      return users;
    },

    // Loads the account token only. The user screen picks the active user at every launch.
    // The dev LAN shortcut (token 'lan-dev') and a no-Home account (flag `noHome`) keep their saved
    // user and server: the account token is the user token.
    restore() {
      const token = store.get('token', null);
      session.accountToken = token;
      if (token === 'lan-dev' || (token && store.get('noHome', false))) {
        session.token = token;
        session.user = store.get('user', null);
        useServer(store.get('server'));
      } else {
        session.token = null;
        session.user = null;
        useServer(null);
      }
      session.userId = null;
      session.restricted = false;
      session.protected = false;
    },

    /**
     * Sets the server's machine id from its `/identity` answer. The dev LAN shortcut saves the server with
     * the placeholder id `lan-dev`; play queue URIs need the real one. A saved record for the same URI follows.
     * @param {string} machineId
     */
    confirmServerId(machineId) {
      if (!session.server || !machineId || session.server.id === machineId) return;
      session.server.id = machineId;
      const saved = store.get('server');
      if (saved && saved.uri === session.server.uri) store.set('server', { ...saved, id: machineId });
    },

    // The saved URI can go stale (DHCP, remote vs. home). Re-resolve it from plex.tv.
    async reconnect() {
      const servers = await auth.getServers(session.token).catch(e => {
        throw tagRoute(session.userId === null ? 'account' : 'user', e);
      });
      const current = session.server && servers.find(s => s.clientIdentifier === session.server.id);
      const resource = current || servers[0];
      if (!resource) throw new Error('No Plex servers on this account');
      const uri = await auth.connect(resource);
      saveServer(resource, uri, persistNow());
      log('reconnected', resource.name, uri);
      return session.server;
    },

    // No Plex Home: the account token is the user token.
    useAccount(onStatus) {
      const flow = newFlow(onStatus);
      const token = session.accountToken;
      guard(flow, () =>
        findServers(flow, token, {
          persist: true,
          token: 'account',
          activate() {
            session.token = token;
            session.user = store.get('user', null);
            session.userId = null;
            session.restricted = false;
            session.protected = false;
          },
        }),
      );
      return flow.handle;
    },

    /**
     * Switches to a Home user. The user's token and server stay in memory: nothing is stored.
     * @param {{id: number, title: string, thumb?: string, restricted: boolean, protected: boolean}} user
     * @param {string | undefined} pin
     * @param {OnStatus} onStatus
     * @returns {Flow}
     */
    switchUser(user, pin, onStatus) {
      const flow = newFlow(onStatus);
      const accountToken = session.accountToken;
      guard(flow, async () => {
        if (user.protected && !pin) {
          flow.emit({ kind: 'pin-needed' });
          return;
        }
        flow.emit({ kind: 'switching', name: user.title });
        const token = await auth.switchUser(user.id, pin, accountToken).catch(e => {
          // plex.tv answers 401 "Invalid PIN" for a wrong PIN. It cannot tell that from a revoked token,
          // so a switch that sent a PIN reads 401 as a wrong PIN. Without a PIN, 401 is a revoked token.
          if (e.status === 401 && pin) return null;
          // A rate limit is "retry later", not a wrong PIN and not a sign-out.
          throw e.status === 429 ? new Error('plex.tv is busy. Wait a moment.') : tagRoute('account', e);
        });
        if (token === null) {
          flow.emit({ kind: 'wrong-pin' });
          return;
        }
        if (!flow.alive()) return;
        await findServers(flow, token, {
          persist: false,
          token: 'user',
          activate() {
            music.leave(); // the stored queue stays: it resumes for the user who played it, and is cleared for any other
            session.token = token;
            session.user = { title: user.title, thumb: user.thumb };
            session.userId = user.id;
            session.restricted = user.restricted;
            session.protected = user.protected;
          },
        });
      });
      return flow.handle;
    },

    chooseServer(token, onStatus) {
      const flow = newFlow(onStatus);
      guard(flow, () => findServers(flow, token, accountCtx()));
      return flow.handle;
    },

    connectTo(token, resource, onStatus) {
      const flow = newFlow(onStatus);
      guard(flow, () => connectResource(flow, resource, accountCtx()));
      return flow.handle;
    },

    signIn(onStatus) {
      const flow = newFlow(onStatus);

      async function start() {
        let pin;
        try {
          pin = await auth.createPin();
        } catch (e) {
          error('createPin failed', e);
          flow.emit({ kind: 'plex-unreachable' });
          flow.later(start, RETRY_MS);
          return;
        }
        if (!flow.alive()) return;
        flow.emit({ kind: 'code', code: pin.code, qrUrl: auth.authAppUrl(pin.code) });
        const expires = timers.now() + (pin.expiresIn || 900) * 1000 - PIN_MARGIN_MS;
        const poll = async () => {
          if (timers.now() > expires) {
            start();
            return;
          }
          let token = null;
          try {
            token = await auth.checkPin(pin.id);
          } catch (e) {
            error('pin poll failed', e);
          }
          if (!flow.alive()) return;
          if (token) {
            await guard(flow, async () => {
              const user = await auth.getUser(token);
              if (!flow.alive()) return;
              writeUser(token, user);
              log('signed in as', session.user.title);
              await findServers(flow, token, accountCtx());
            });
            return;
          }
          flow.later(poll, POLL_MS);
        };
        flow.later(poll, POLL_MS);
      }

      start();
      return flow.handle;
    },
  };
}

export const connection = createConnection({
  auth: plexAuth,
  store: plexStore,
  timers: realTimers,
});
