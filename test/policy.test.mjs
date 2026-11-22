import { test } from 'node:test';
import assert from 'node:assert/strict';
import { capabilitiesFor, deviceCapabilities } from '../app/js/platform/capabilities.js';

test('capabilitiesFor picks the row for an exact version', () => {
  assert.equal(capabilitiesFor('4.0').version, '4.0');
  assert.equal(capabilitiesFor('6.5').version, '6.5');
});

test('capabilitiesFor gives a newer version the highest row', () => {
  assert.equal(capabilitiesFor('7.0').version, '6.5');
});

test('capabilitiesFor gives an unknown version the 4.0 row', () => {
  assert.equal(capabilitiesFor(null).version, '4.0');
  assert.equal(capabilitiesFor(undefined).version, '4.0');
  assert.equal(capabilitiesFor('abc').version, '4.0');
});

test('capabilitiesFor picks the row at or below an in-between version', () => {
  assert.equal(capabilitiesFor('5.3').version, '5.0');
});

test('deviceCapabilities gives a browser the 4.0 row', () => {
  assert.equal(deviceCapabilities().version, '4.0');
});

test('deviceCapabilities reads the Tizen platform version', () => {
  globalThis.tizen = {
    systeminfo: {
      getCapability(key) {
        assert.equal(key, 'http://tizen.org/feature/platform.version');
        return '5.5';
      },
    },
  };
  try {
    assert.equal(deviceCapabilities().version, '5.5');
  } finally {
    delete globalThis.tizen;
  }
});
