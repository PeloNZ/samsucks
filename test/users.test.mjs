import assert from 'node:assert/strict';
import { test } from 'node:test';

// Fakes for the browser globals the user screen and its imports touch.
class FakeEl {
  constructor(tag) {
    this.tag = tag;
    this.className = '';
    this.children = [];
    this.textContent = '';
    this.innerHTML = '';
    this.style = {};
    const classes = () => new Set(this.className.split(' ').filter(Boolean));
    this.classList = {
      add: c => {
        this.className = [...classes().add(c)].join(' ');
      },
      remove: c => {
        const s = classes();
        s.delete(c);
        this.className = [...s].join(' ');
      },
      toggle: (c, on) => ((on === undefined ? !classes().has(c) : on) ? this.classList.add(c) : this.classList.remove(c)),
      contains: c => classes().has(c),
    };
  }
  appendChild(c) {
    this.children.push(c);
    c.parentNode = this;
    return c;
  }
  removeChild(c) {
    this.children = this.children.filter(x => x !== c);
    c.parentNode = null;
    return c;
  }
  insertBefore(c) {
    return this.appendChild(c);
  }
  getContext(kind) {
    if (kind !== '2d') return null;
    return { createImageData: () => ({ data: { set() {} } }), putImageData() {} };
  }
  all(cls, found = []) {
    if (this.classList.contains(cls)) found.push(this);
    for (const c of this.children) c.all(cls, found);
    return found;
  }
  find(cls) {
    return this.all(cls)[0] || null;
  }
  count() {
    return 1 + this.children.reduce((n, c) => n + c.count(), 0);
  }
}
globalThis.document = {
  createElement: tag => new FakeEl(tag),
  body: new FakeEl('body'),
  documentElement: new FakeEl('html'),
  addEventListener() {},
};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const { UsersScreen } = await import('../app/js/screens/users.js');

const flush = () => new Promise(resolve => setImmediate(resolve));

const USERS = [
  { id: 11, title: 'Chris', thumb: 't1', restricted: false, protected: true },
  { id: 12, title: 'Sam', thumb: 't2', restricted: false, protected: false },
  { id: 13, title: 'Mia', thumb: 't3', restricted: true, protected: false },
  { id: 14, title: 'Leo', thumb: 't4', restricted: true, protected: true },
];

// The connection is a fake: this seam tests the screen, not Plex.
function fakeConnection({ users = USERS, listError = null } = {}) {
  const c = {
    listCalls: 0,
    switches: [],
    cancels: 0,
    accountCalls: 0,
    users,
    listError,
    async listUsers() {
      c.listCalls++;
      if (c.listError) throw c.listError;
      return c.users;
    },
    switchUser(user, pin, onStatus) {
      c.switches.push({ user, pin, onStatus });
      return { cancel: () => c.cancels++ };
    },
    useAccount(onStatus) {
      c.accountCalls++;
      c.accountStatus = onStatus;
      return { cancel() {} };
    },
  };
  return c;
}

async function open(options) {
  const connection = fakeConnection(options);
  const done = [];
  const signOuts = [];
  const opened = [];
  const screen = UsersScreen({
    connection,
    onDone: () => done.push(true),
    onSignOut: () => signOuts.push(true),
    openPicker: picker => opened.push(picker),
  });
  connection.signOuts = signOuts;
  await flush();
  return { connection, done, screen, opened };
}

const focused = screen => screen.el.all('user').filter(u => u.classList.contains('focus'));
const nameOf = tile => tile.find('user-name').textContent;

test('shows each Home user as a tile with a name, a lock on protected users and a tag on restricted users; the first is focused', async () => {
  const { screen } = await open();
  const tiles = screen.el.all('user');
  assert.deepEqual(tiles.map(nameOf), ['Chris', 'Sam', 'Mia', 'Leo']);
  assert.deepEqual(
    tiles.map(t => t.find('user-avatar').find('user-letter').textContent),
    ['C', 'S', 'M', 'L'],
  );
  assert.deepEqual(
    tiles.map(t => !!t.find('user-lock')),
    [true, false, false, true],
  );
  assert.deepEqual(
    tiles.map(t => (t.find('user-tag') ? t.find('user-tag').textContent : null)),
    [null, null, 'Restricted', 'Restricted'],
  );
  assert.deepEqual(focused(screen).map(nameOf), ['Chris']);
  assert.equal(screen.el.find('users-title').textContent, 'Who is watching?');
});

test('right and left move focus one user at a time and stop at the ends, creating no DOM nodes', async () => {
  const { screen } = await open();
  const nodes = screen.el.count();
  assert.equal(screen.onKey('left'), true);
  assert.deepEqual(focused(screen).map(nameOf), ['Chris']);
  assert.equal(screen.onKey('right'), true);
  assert.deepEqual(focused(screen).map(nameOf), ['Sam']);
  screen.onKey('right');
  screen.onKey('right');
  assert.equal(screen.onKey('right'), true);
  assert.deepEqual(focused(screen).map(nameOf), ['Leo']);
  screen.onKey('left');
  assert.deepEqual(focused(screen).map(nameOf), ['Mia']);
  assert.equal(screen.el.count(), nodes);
});

test('Enter on an unprotected user starts the switch, shows its status, and opens the app on done', async () => {
  const { screen, connection, done } = await open();
  screen.onKey('right');
  assert.equal(screen.onKey('enter'), true);
  assert.equal(connection.switches.length, 1);
  assert.equal(connection.switches[0].user.title, 'Sam');
  connection.switches[0].onStatus({ kind: 'switching', name: 'Sam' });
  assert.equal(screen.el.find('users-status').textContent, 'Switching to Sam…');
  connection.switches[0].onStatus({ kind: 'connecting', name: 'Home' });
  assert.equal(screen.el.find('users-status').textContent, 'Connecting to Home…');
  assert.deepEqual(done, []);
  connection.switches[0].onStatus({ kind: 'done' });
  assert.deepEqual(done, [true]);
});

// The PIN pad: helpers read it through the DOM, as a viewer sees it.
const padOpen = screen => {
  const pad = screen.el.find('pin');
  return !!pad && pad.classList.contains('open');
};
const keyLabel = key => key.textContent || (key.innerHTML ? 'delete' : '');
const focusedKey = screen =>
  screen.el
    .all('pin-key')
    .filter(k => k.classList.contains('focus'))
    .map(keyLabel);
const filledDots = screen => screen.el.all('pin-dot').filter(d => d.classList.contains('filled')).length;
const press = (screen, ...actions) => actions.forEach(a => screen.onKey(a));
// Focus starts on 1. This walks to a digit and presses it.
const POSITION = { 1: [0, 0], 2: [0, 1], 3: [0, 2], 4: [1, 0], 5: [1, 1], 6: [1, 2], 7: [2, 0], 8: [2, 1], 9: [2, 2], 0: [3, 1] };
function typeDigit(screen, digit, from = POSITION[1]) {
  const [r, c] = POSITION[digit];
  press(screen, ...Array(Math.max(0, from[0] - r)).fill('up'), ...Array(Math.max(0, r - from[0])).fill('down'));
  press(screen, ...Array(Math.max(0, from[1] - c)).fill('left'), ...Array(Math.max(0, c - from[1])).fill('right'));
  press(screen, 'enter');
  return POSITION[digit];
}

test('Enter on a protected user opens the PIN pad for that user and starts no switch', async () => {
  const { screen, connection } = await open();
  assert.equal(padOpen(screen), false);
  assert.equal(screen.onKey('enter'), true);
  assert.equal(padOpen(screen), true);
  assert.equal(connection.switches.length, 0);
  assert.equal(screen.el.find('pin').find('pin-name').textContent, 'Chris');
  assert.equal(screen.el.find('pin').find('user-letter').textContent, 'C');
});

test('the pad shows four empty dots and the keys 1 to 9, 0 and delete, with focus on 1', async () => {
  const { screen } = await open();
  screen.onKey('enter');
  assert.equal(screen.el.all('pin-dot').length, 4);
  assert.equal(filledDots(screen), 0);
  assert.deepEqual(screen.el.all('pin-key').map(keyLabel), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'delete']);
  assert.deepEqual(focusedKey(screen), ['1']);
});

test('arrows move pad focus across the grid, skip the empty cell, and create no DOM nodes', async () => {
  const { screen } = await open();
  screen.onKey('enter');
  const nodes = screen.el.count();
  press(screen, 'right', 'right', 'right');
  assert.deepEqual(focusedKey(screen), ['3']);
  press(screen, 'down', 'down', 'down');
  assert.deepEqual(focusedKey(screen), ['delete']);
  press(screen, 'left');
  assert.deepEqual(focusedKey(screen), ['0']);
  press(screen, 'left'); // the empty cell is not a stop
  assert.deepEqual(focusedKey(screen), ['0']);
  press(screen, 'up', 'up', 'up', 'up');
  assert.deepEqual(focusedKey(screen), ['2']);
  press(screen, 'left', 'left', 'down', 'down', 'down'); // 1, 4, 7, then the empty cell is not a stop
  assert.deepEqual(focusedKey(screen), ['7']);
  assert.equal(screen.el.count(), nodes);
});

test('the pad opens with focus on 1 each time', async () => {
  const { screen } = await open();
  screen.onKey('enter');
  press(screen, 'right', 'down');
  screen.onKey('back');
  press(screen, 'enter');
  assert.deepEqual(focusedKey(screen), ['1']);
});

test('each digit fills a dot, shows no digit, and the fourth digit submits once with the PIN', async () => {
  const { screen, connection } = await open();
  screen.onKey('enter');
  let at = typeDigit(screen, 1);
  at = typeDigit(screen, 2, at);
  assert.equal(filledDots(screen), 2);
  assert.ok(screen.el.all('pin-dot').every(d => d.textContent === ''));
  at = typeDigit(screen, 3, at);
  assert.equal(connection.switches.length, 0);
  at = typeDigit(screen, 0, at);
  assert.equal(connection.switches.length, 1);
  assert.equal(connection.switches[0].user.title, 'Chris');
  assert.equal(connection.switches[0].pin, '1230');
  typeDigit(screen, 5, at); // while the switch runs, more digits do nothing
  assert.equal(connection.switches.length, 1);
});

test('delete removes the last digit', async () => {
  const { screen } = await open();
  screen.onKey('enter');
  let at = typeDigit(screen, 1);
  at = typeDigit(screen, 2, at);
  press(screen, 'down', 'down', 'down', 'right'); // from 2 to 0, then delete
  press(screen, 'enter');
  assert.equal(filledDots(screen), 1);
  press(screen, 'enter');
  assert.equal(filledDots(screen), 0);
  press(screen, 'enter'); // delete on no digits does nothing
  assert.equal(filledDots(screen), 0);
});

// Types 1, 2, 3, 0 and returns where focus ended.
function typePin(screen) {
  let at = typeDigit(screen, 1);
  at = typeDigit(screen, 2, at);
  at = typeDigit(screen, 3, at);
  return typeDigit(screen, 0, at);
}
const padMessage = screen => screen.el.find('pin-msg');

test('wrong-pin clears the dots, shows "Wrong PIN. Try again." in coral, and a second PIN submits', async () => {
  const { screen, connection } = await open();
  screen.onKey('enter');
  const at = typePin(screen);
  connection.switches[0].onStatus({ kind: 'switching', name: 'Chris' });
  assert.equal(padMessage(screen).textContent, 'Switching to Chris…');
  connection.switches[0].onStatus({ kind: 'wrong-pin' });
  assert.equal(filledDots(screen), 0);
  assert.equal(padMessage(screen).textContent, 'Wrong PIN. Try again.');
  assert.equal(padMessage(screen).classList.contains('bad'), true);
  assert.deepEqual(focusedKey(screen), ['0']);
  const nodes = screen.el.count();
  let next = typeDigit(screen, 4, at);
  assert.equal(padMessage(screen).textContent, '');
  assert.equal(padMessage(screen).classList.contains('bad'), false);
  next = typeDigit(screen, 5, next);
  next = typeDigit(screen, 6, next);
  typeDigit(screen, 7, next);
  assert.equal(connection.switches.length, 2);
  assert.equal(connection.switches[1].pin, '4567');
  assert.equal(screen.el.count(), nodes);
});

test('a plex.tv rate limit (429) on the pad shows the retry message in the pad, clears the dots, and the viewer can type again', async () => {
  const { screen, connection } = await open();
  screen.onKey('enter');
  const at = typePin(screen);
  connection.switches[0].onStatus({ kind: 'failed', message: 'plex.tv is busy. Wait a moment.' });
  assert.equal(padMessage(screen).textContent, 'plex.tv is busy. Wait a moment.');
  assert.equal(padMessage(screen).classList.contains('bad'), false);
  assert.equal(filledDots(screen), 0);
  typeDigit(screen, 1, at);
  assert.equal(filledDots(screen), 1);
});

test('Back on the pad cancels a running switch and returns to the user list', async () => {
  const { screen, connection } = await open();
  screen.onKey('enter');
  typePin(screen);
  assert.equal(connection.cancels, 0);
  assert.equal(screen.onKey('back'), true);
  assert.equal(connection.cancels, 1);
  assert.equal(padOpen(screen), false);
  screen.onKey('right');
  assert.deepEqual(focused(screen).map(nameOf), ['Sam']);
});

test('no-servers on the pad clears the dots and unlocks the keys', async () => {
  const { screen, connection } = await open();
  screen.onKey('enter');
  const at = typePin(screen);
  connection.switches[0].onStatus({ kind: 'no-servers' });
  assert.equal(filledDots(screen), 0);
  assert.equal(padMessage(screen).textContent, 'No Plex Media Servers on this account.');
  typeDigit(screen, 1, at);
  assert.equal(filledDots(screen), 1);
});

test('Back does nothing at launch: the screen takes the key so the router does not exit the app', async () => {
  const { screen } = await open();
  assert.equal(screen.onKey('back'), true);
});

test('an account with no Plex Home acts as the account and opens the app on done', async () => {
  const { screen, connection, done } = await open({ users: null });
  assert.equal(connection.accountCalls, 1);
  connection.accountStatus({ kind: 'finding-servers' });
  assert.equal(screen.el.find('users-status').textContent, 'Finding your servers…');
  connection.accountStatus({ kind: 'done' });
  assert.deepEqual(done, [true]);
});

test('plex.tv unreachable on the user screen says OK retries, and Enter asks again', async () => {
  const { screen, connection } = await open({ listError: new Error('offline') });
  assert.equal(screen.el.find('users-status').textContent, "Can't reach plex.tv. Press OK to retry.");
  connection.listError = null;
  assert.equal(screen.onKey('enter'), true);
  await flush();
  assert.equal(connection.listCalls, 2);
  assert.equal(screen.el.all('user').length, 4);
  assert.equal(screen.el.find('users-status').textContent, '');
});

test('a plex.tv rate limit (429) on the list says plex.tv is busy, and Enter asks again', async () => {
  const { screen, connection } = await open({ listError: Object.assign(new Error('HTTP 429'), { status: 429 }) });
  assert.match(screen.el.find('users-status').textContent, /busy/i);
  await screen.onKey('enter');
  await flush();
  assert.equal(connection.listCalls, 2);
});

test('a failed switch shows the message, and Enter retries the same user', async () => {
  const { screen, connection } = await open();
  screen.onKey('right');
  screen.onKey('enter');
  connection.switches[0].onStatus({ kind: 'failed', message: 'plex.tv is busy. Wait a moment.' });
  assert.equal(screen.el.find('users-status').textContent, 'plex.tv is busy. Wait a moment. Press OK to retry.');
  screen.onKey('enter');
  assert.equal(connection.switches.length, 2);
  assert.equal(connection.switches[1].user.title, 'Sam');
});

test('destroy() cancels the active switch', async () => {
  const { screen, connection } = await open();
  screen.onKey('right');
  screen.onKey('enter');
  assert.equal(connection.cancels, 0);
  screen.destroy();
  assert.equal(connection.cancels, 1);
});

test('destroy() makes a late user list do nothing', async () => {
  let resolveList;
  const connection = fakeConnection();
  connection.listUsers = () =>
    new Promise(resolve => {
      resolveList = resolve;
    });
  const screen = UsersScreen({ connection, onDone() {} });
  screen.destroy();
  resolveList(null);
  await flush();
  assert.equal(connection.accountCalls, 0);
});

test('several servers after a switch open the server list; choosing one connects through choose()', async () => {
  const { connection, screen, opened, done } = await open();
  screen.onKey('right');
  screen.onKey('enter');
  const chosen = [];
  const servers = [{ name: 'Home' }, { name: 'Den' }];
  connection.switches[0].onStatus({
    kind: 'pick',
    servers,
    choose: (resource, onStatus) => {
      chosen.push(resource.name);
      onStatus({ kind: 'done' });
      return { cancel() {} };
    },
  });
  assert.equal(opened.length, 1);
  assert.equal(opened[0].name, 'picker');
  opened[0].onKey('down');
  opened[0].onKey('enter');
  assert.deepEqual(chosen, ['Den']);
  assert.deepEqual(done, [true]);
});

test('a failed no-Home connect shows the message, and Enter connects again', async () => {
  const { screen, connection } = await open({ users: null });
  connection.accountStatus({ kind: 'failed', message: 'Could not reach Home' });
  assert.equal(screen.el.find('users-status').textContent, 'Could not reach Home Press OK to retry.');
  screen.onKey('enter');
  assert.equal(connection.accountCalls, 2);
});

// 401 routing: connection.js tags a failure with `route` (login or users).
const routed = (status, route) => Object.assign(new Error('HTTP ' + status), { status, route });

test('a 401 from plex.tv for the account token on the list signs out: onSignOut runs, no retry text', async () => {
  const { screen, connection } = await open({ listError: routed(401, 'login') });
  assert.equal(connection.signOuts.length, 1);
  assert.equal(screen.el.find('users-status').textContent, '');
});

test('a switch that fails with route login signs out', async () => {
  const { screen, connection } = await open();
  screen.onKey('right');
  screen.onKey('enter');
  connection.switches[0].onStatus({ kind: 'failed', message: 'HTTP 401', route: 'login' });
  assert.equal(connection.signOuts.length, 1);
});

test('a no-Home connect that fails with route login signs out', async () => {
  const { connection } = await open({ users: null });
  connection.accountStatus({ kind: 'failed', message: 'HTTP 401', route: 'login' });
  assert.equal(connection.signOuts.length, 1);
});

test('a switch that fails with route users loads the user list again and replaces the tiles', async () => {
  const { screen, connection } = await open();
  screen.onKey('right');
  screen.onKey('enter');
  connection.users = USERS.slice(0, 2);
  connection.switches[0].onStatus({ kind: 'failed', message: 'HTTP 403', route: 'users' });
  await flush();
  assert.equal(connection.listCalls, 2);
  assert.equal(screen.el.all('user').length, 2);
  assert.equal(connection.signOuts.length, 0);
});

// Digit keys (number keys of the remote, or the keyboard) enter a digit whatever key has focus.
test('digit actions on the open pad fill dots, submit once on the fourth, and ignore extras while the switch runs', async () => {
  const { screen, connection } = await open();
  screen.onKey('enter');
  assert.equal(screen.onKey('digit1'), true);
  assert.equal(filledDots(screen), 1);
  assert.deepEqual(focusedKey(screen), ['1']); // focus does not move
  press(screen, 'down', 'digit2');
  assert.equal(filledDots(screen), 2);
  press(screen, 'digit3');
  assert.equal(connection.switches.length, 0);
  press(screen, 'digit0');
  assert.equal(connection.switches.length, 1);
  assert.equal(connection.switches[0].pin, '1230');
  press(screen, 'digit9', 'digit8');
  assert.equal(connection.switches.length, 1);
  assert.equal(filledDots(screen), 4);
});

test('digit actions work after a wrong PIN and mix with key presses', async () => {
  const { screen, connection } = await open();
  screen.onKey('enter');
  press(screen, 'digit1', 'digit2', 'digit3', 'digit4');
  connection.switches[0].onStatus({ kind: 'wrong-pin' });
  assert.equal(filledDots(screen), 0);
  press(screen, 'digit5');
  assert.equal(filledDots(screen), 1);
  assert.equal(padMessage(screen).textContent, '');
  press(screen, 'enter'); // focus is on 1
  press(screen, 'digit6', 'digit7');
  assert.equal(connection.switches.length, 2);
  assert.equal(connection.switches[1].pin, '5167');
});

test('digit actions are not taken when the pad is closed', async () => {
  const { screen, connection } = await open();
  assert.equal(screen.onKey('digit1'), false);
  assert.equal(padOpen(screen), false);
  screen.onKey('enter');
  screen.onKey('back');
  assert.equal(screen.onKey('digit1'), false);
  assert.equal(connection.switches.length, 0);
});
