import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const appDir = new URL('../app/', import.meta.url);
const xml = readFileSync(new URL('config.xml', appDir), 'utf8');
const attr = (tag, name) => new RegExp('<' + tag + '\\b[^>]*\\s' + name + '="([^"]*)"').exec(xml)?.[1];

test('the widget version is MAJOR.MINOR.PATCH, which the release workflow compares with the tag', () => {
  assert.match(attr('widget', 'version') ?? '', /^\d+\.\d+\.\d+$/);
});

test('the Tizen package ID is 10 letters and digits, and the application ID starts with it', () => {
  const pkg = attr('tizen:application', 'package') ?? '';
  assert.match(pkg, /^[A-Za-z0-9]{10}$/);
  assert.ok((attr('tizen:application', 'id') ?? '').startsWith(pkg + '.'));
});

test('the required Tizen version is MAJOR.MINOR', () => {
  assert.match(attr('tizen:application', 'required_version') ?? '', /^\d+\.\d+$/);
});

test('the content page and the icon exist in app/', () => {
  for (const [tag, label] of [
    ['content', 'content'],
    ['icon', 'icon'],
  ]) {
    const src = attr(tag, 'src');
    assert.ok(src, label + ' has a src');
    assert.ok(existsSync(new URL(src, appDir)), src + ' exists');
  }
});
