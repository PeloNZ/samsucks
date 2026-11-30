// Text with paragraphs: one <p> per line of the text, empty lines dropped.
import { h } from '../util/dom.js';

/**
 * Replaces the content of `el` with one paragraph element (class `about-para`) for each non-empty line of `text`.
 * @param {HTMLElement} el
 * @param {string} text
 */
export function setParagraphs(el, text) {
  while (el.children.length) el.removeChild(el.children[0]);
  String(text == null ? '' : text)
    .split('\n')
    .forEach(line => {
      const t = line.trim();
      if (t) h('p', 'about-para', el).textContent = t;
    });
}
