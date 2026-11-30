import assert from 'node:assert/strict';
import { test } from 'node:test';

const { sameName } = await import('../app/js/util/names.js');

test('sameName ignores case, extra spaces, edge spaces and a leading "the "', () => {
  assert.equal(sameName('The Smashing Pumpkins', 'Smashing Pumpkins'), true);
  assert.equal(sameName('smashing   PUMPKINS', ' Smashing Pumpkins '), true);
  assert.equal(sameName('Ronnie James Dio feat Black Sabbath', 'DIO'), false);
  assert.equal(sameName('Theory of a Deadman', 'ory of a Deadman'), false);
});
