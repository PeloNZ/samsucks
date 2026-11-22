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

const withSections = { id: 'video', sections: { movie: {}, show: {} }, hubTypes: ['movie', 'mixed'] };

test('acceptsSection is true for a declared section type and false for artist', () => {
  const registry = createRegistry([withSections]);
  assert.equal(registry.acceptsSection({ type: 'show' }), true);
  assert.equal(registry.acceptsSection({ type: 'artist' }), false);
});

test('acceptsHub is true for a declared hub type and false for an undeclared one', () => {
  const registry = createRegistry([withSections]);
  assert.equal(registry.acceptsHub({ type: 'mixed' }), true);
  assert.equal(registry.acceptsHub({ type: 'artist' }), false);
});

test('two features that declare the same section type throw, naming both ids and the type', () => {
  const clash = { id: 'other', sections: { show: {} } };
  assert.throws(
    () => createRegistry([withSections, clash]),
    e => ['video', 'other', 'show'].every(word => e.message.includes(word)),
  );
});

test('two features that declare the same hub type throw, naming both ids and the type', () => {
  const clash = { id: 'other', hubTypes: ['mixed'] };
  assert.throws(
    () => createRegistry([withSections, clash]),
    e => ['video', 'other', 'mixed'].every(word => e.message.includes(word)),
  );
});
