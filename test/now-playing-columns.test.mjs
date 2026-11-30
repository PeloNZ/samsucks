import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const css = readFileSync(new URL('../app/css/app.css', import.meta.url), 'utf8');

// The declarations of every block whose selector list holds `selector`.
const decls = selector => {
  let out = '';
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (m[1].split(',').some(s => s.trim() === selector)) out += m[2];
  }
  return out;
};
const px = (selector, prop) => {
  const m = new RegExp('(?:^|[;\\s])' + prop + ':\\s*(\\d+)px').exec(decls(selector));
  return m ? Number(m[1]) : null;
};

// The row is a flex line with no layout engine in the fake DOM, so the test reads the CSS: a column starts at the same x
// on every row only when every column but the title has a fixed width that cannot shrink or grow with its text.
test('Up next: the number, artist and time columns have fixed widths, so each starts at the same x on every row', () => {
  for (const col of ['.np-row-num', '.np-row-artist', '.np-row-time']) {
    assert.ok(px(col, 'width'), col + ' has a fixed width');
    assert.match(decls(col), /flex:\s*none|flex-shrink:\s*0/, col + ' does not shrink');
  }
  assert.match(decls('.np-row-title'), /flex:\s*1/);
});
