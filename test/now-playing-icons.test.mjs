import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as icons from '../app/js/ui/icons.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test("the Material icons keep Material's viewBox and fill with currentColor; the 24-unit icons keep theirs", () => {
  for (const name of ['previous', 'next', 'playArrow', 'pauseBars', 'shuffle', 'repeat', 'repeatOne']) {
    assert.match(icons[name], /^<svg viewBox="0 -960 960 960"><path fill="currentColor" d="[^"]+"\/><\/svg>$/, name);
  }
  assert.match(icons.play, /^<svg viewBox="0 0 24 24">/);
  assert.match(icons.pause, /^<svg viewBox="0 0 24 24">/);
});

test('NOTICE credits Material Symbols under the Apache License 2.0', () => {
  assert.ok(existsSync(new URL('../NOTICE', import.meta.url)));
  const notice = read('../NOTICE');
  assert.match(notice, /Material Symbols/);
  assert.match(notice, /Apache License,? Version 2\.0/);
});

// The rules for the one block that holds `selector` (an exact selector list entry).
const rule = (css, selector) => {
  const re = new RegExp('(?:^|\\})\\s*' + selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}');
  const m = re.exec(css);
  return m ? m[1] : null;
};

test('the Shuffle and Repeat toggles are dim off and coral on, with no dot before them', () => {
  const css = read('../app/css/app.css');
  assert.match(rule(css, '.np-toggle') || '', /color:\s*var\(--dim\)/);
  assert.match(rule(css, '.np-toggle.on') || '', /color:\s*var\(--coral\)/);
  assert.ok(!css.includes('.np-button.on::before'));
  assert.ok(!css.includes('"●"'));
});

test('a focused toggle is dark on the cream focus ring, and coral when on', () => {
  const css = read('../app/css/app.css');
  assert.match(rule(css, '.np-toggle.focus') || '', /color:\s*var\(--bg\)/);
  assert.ok(css.indexOf('.np-toggle.focus {') < css.indexOf('.np-toggle.on {'), 'on comes after focus so coral wins');
});
