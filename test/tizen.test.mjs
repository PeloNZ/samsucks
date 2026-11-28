import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { actionsFor, deviceInfo, isTizen, registerKeys } from '../app/js/platform/tizen.js';

afterEach(() => {
  globalThis.window = undefined;
});

// KEYMAP is module state and has no reset. A key code with no action gives no action.
const EXTRA_CODE = 99999;
afterEach(() => registerKeys([{ name: 'Extra', code: EXTRA_CODE, action: undefined }]));

test('isTizen reads window.tizen when it is called, not when the module loads', () => {
  globalThis.window = {};
  assert.equal(isTizen(), false);
  globalThis.window = { tizen: {} };
  assert.equal(isTizen(), true);
});

test('isTizen is false when there is no window', () => {
  assert.equal(isTizen(), false);
});

test('deviceInfo reports the Samsung platform on a TV and Web elsewhere', () => {
  globalThis.window = { tizen: {} };
  assert.equal(deviceInfo().platform, 'Samsung');
  globalThis.window = {};
  assert.equal(deviceInfo().platform, 'Web');
});

const key = (keyCode, mods = {}) => ({ keyCode, metaKey: false, ctrlKey: false, ...mods });

test('top-row and numpad digit keyCodes give digit0 to digit9', () => {
  for (let d = 0; d <= 9; d++) {
    assert.equal(actionsFor(key(48 + d))[0], `digit${d}`);
    assert.deepEqual(actionsFor(key(96 + d)), [`digit${d}`]);
  }
});

test('digits 5 to 9 and 0 have no other action; 1 to 4 fall back to a colour action', () => {
  for (const d of [0, 5, 6, 7, 8, 9]) assert.deepEqual(actionsFor(key(48 + d)), [`digit${d}`]);
  assert.deepEqual(actionsFor(key(49)), ['digit1', 'red']);
  assert.deepEqual(actionsFor(key(50)), ['digit2', 'green']);
  assert.deepEqual(actionsFor(key(51)), ['digit3', 'yellow']);
  assert.deepEqual(actionsFor(key(52)), ['digit4', 'blue']);
});

test('the TV colour buttons and other keys give one action and no digit', () => {
  assert.deepEqual(actionsFor(key(403)), ['red']);
  assert.deepEqual(actionsFor(key(13)), ['enter']);
  assert.deepEqual(actionsFor(key(65)), []);
});

test('a digit pressed with Cmd or Ctrl gives no action', () => {
  assert.deepEqual(actionsFor(key(49, { metaKey: true })), []);
  assert.deepEqual(actionsFor(key(57, { ctrlKey: true })), []);
});

const ALL_KEYS = [
  'MediaPlayPause',
  'MediaPlay',
  'MediaPause',
  'MediaStop',
  'MediaFastForward',
  'MediaRewind',
  'MediaTrackNext',
  'MediaTrackPrevious',
  'ColorF0Red',
  'ColorF1Green',
  'ColorF2Yellow',
  'ColorF3Blue',
  'Info',
  ...'0123456789',
];
const NEVER = [
  'XF86Back',
  'Back',
  'Return',
  'Exit',
  'XF86Exit',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Enter',
  'VolumeUp',
  'VolumeDown',
  'VolumeMute',
  'ChannelUp',
  'ChannelDown',
];

// A fake TV. `supported` is what getSupportedKeys() lists; `batches` holds the names of each registerKeyBatch call.
function runRegisterKeys({ supported = ALL_KEYS, extra, failBatch = false } = {}) {
  const batches = [];
  const singles = [];
  globalThis.window = {
    tizen: {
      tvinputdevice: {
        getSupportedKeys: () => supported.map(name => ({ name, code: 0 })),
        registerKeyBatch: (names, ok, fail) => {
          batches.push(names);
          if (failBatch) fail({ name: 'InvalidValuesError' });
          else ok();
        },
        registerKey: name => singles.push(name),
      },
    },
  };
  globalThis.tizen = globalThis.window.tizen;
  try {
    registerKeys(extra);
  } finally {
    globalThis.tizen = undefined;
  }
  return { batches, singles };
}

test('registerKeys registers every key in one registerKeyBatch call and never registerKey', () => {
  const { batches, singles } = runRegisterKeys();
  assert.equal(batches.length, 1);
  assert.deepEqual(singles, []);
  for (const name of ALL_KEYS) assert.ok(batches[0].includes(name), `registers ${name}`);
});

test('registerKeys never registers Back, arrows, Enter, Exit, volume or channel keys', () => {
  const { batches } = runRegisterKeys({ supported: [...ALL_KEYS, ...NEVER] });
  for (const name of NEVER) assert.ok(!batches[0].includes(name), `does not register ${name}`);
});

test('registerKeys skips a key getSupportedKeys does not list', () => {
  const { batches } = runRegisterKeys({ supported: ALL_KEYS.filter(k => k !== 'MediaTrackNext' && k !== 'MediaTrackPrevious') });
  assert.ok(!batches[0].includes('MediaTrackNext'));
  assert.ok(!batches[0].includes('MediaTrackPrevious'));
  assert.ok(batches[0].includes('MediaFastForward'));
});

test('registerKeys registers extra key names on a TV', () => {
  const { batches } = runRegisterKeys({
    supported: [...ALL_KEYS, 'ExtraKey'],
    extra: [{ name: 'ExtraKey', code: EXTRA_CODE, action: 'x' }],
  });
  assert.ok(batches[0].includes('ExtraKey'));
  assert.ok(batches[0].includes('ColorF0Red'));
});

test('registerKeys does not throw when the batch fails', () => {
  assert.doesNotThrow(() => runRegisterKeys({ failBatch: true }));
});

test('registerKeys maps extra key codes to their actions, on a TV or not', () => {
  assert.deepEqual(actionsFor(key(EXTRA_CODE)), []);
  registerKeys([{ name: 'MediaTrackPrevious', code: EXTRA_CODE, action: 'prev' }]);
  assert.deepEqual(actionsFor(key(EXTRA_CODE)), ['prev']);
});

test('the remote track keys and desktop N and B send track actions', () => {
  assert.deepEqual(actionsFor(key(10233)), ['nexttrack']); // MediaTrackNext
  assert.deepEqual(actionsFor(key(10232)), ['prevtrack']); // MediaTrackPrevious
  assert.deepEqual(actionsFor(key(78)), ['nexttrack']); // N
  assert.deepEqual(actionsFor(key(66)), ['prevtrack']); // B
});
