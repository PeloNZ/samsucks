import assert from 'node:assert/strict';
import { test } from 'node:test';

const { statusText } = await import('../app/js/ui/server-picker.js');

test('finding-servers text is right after a user switch as well as after sign-in', () => {
  assert.equal(statusText({ kind: 'finding-servers' }), 'Finding your servers…');
});

test('switching names the user', () => {
  assert.equal(statusText({ kind: 'switching', name: 'Sam' }), 'Switching to Sam…');
});
