import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as icons from '../app/js/ui/icons.js';

test("the station symbols keep Material's viewBox and fill with currentColor, and NOTICE lists them", () => {
  const notice = readFileSync(new URL('../NOTICE', import.meta.url), 'utf8');
  for (const name of ['libraryMusic', 'diamond', 'history', 'album', 'radio']) {
    assert.match(icons[name], /^<svg viewBox="0 -960 960 960"><path fill="currentColor" d="[^"]+"\/><\/svg>$/, name);
    assert.ok(notice.includes(name), 'NOTICE lists ' + name);
  }
});
