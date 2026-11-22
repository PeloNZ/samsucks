import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRegistry } from '../app/js/features/registry.js';

const art = () => '/x';
const video = { id: 'video', types: { movie: { art }, clip: {} } };
const photos = { id: 'photos', types: { photo: { title: () => 'P' } } };

test('type() returns the declaring feature entry', () => {
  const registry = createRegistry([video, photos]);
  assert.equal(registry.type('movie').art, art);
  assert.equal(registry.type('photo').title({}, 'grid'), 'P');
});

test('type() returns null for an undeclared type', () => {
  assert.equal(createRegistry([video]).type('artist'), null);
});

test('features keep the list order', () => {
  assert.deepEqual(
    createRegistry([photos, video]).features.map(f => f.id),
    ['photos', 'video'],
  );
});

test('two features that declare the same item type throw, naming both ids and the type', () => {
  const clash = { id: 'other', types: { clip: {} } };
  assert.throws(
    () => createRegistry([video, clash]),
    e => ['video', 'other', 'clip'].every(word => e.message.includes(word)),
  );
});

test('a feature without types builds', () => {
  assert.equal(createRegistry([{ id: 'bare' }]).type('movie'), null);
});
