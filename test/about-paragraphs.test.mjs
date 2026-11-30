import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installFakeDom } from './fake-dom.mjs';

installFakeDom();

const { createAbout } = await import('../app/js/ui/about.js');

const paragraphs = el => el.all('about-para').map(p => p.textContent);

test('the bio box shows one paragraph per line; empty lines are dropped and the cut ends with an ellipsis', () => {
  const text = 'First paragraph.\n\nSecond paragraph.\r\n   \nThird paragraph that is long enough to be cut by the limit.';
  const about = createAbout(null, { open() {} }, null, { chars: 70 });
  about.set({ summary: text });
  assert.deepEqual(paragraphs(about.el.find('about-bio')), ['First paragraph.', 'Second paragraph.', 'Third paragraph that is long…']);
});

test('a refill replaces the paragraphs of the earlier text', () => {
  const about = createAbout(null, { open() {} });
  about.set({ summary: 'One\nTwo\nThree' });
  about.set({ summary: 'Four' });
  assert.deepEqual(paragraphs(about.el.find('about-bio')), ['Four']);
});
