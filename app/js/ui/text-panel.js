// A full-text overlay: long text (an artist bio, an album review) that scrolls with Up and Down.
// While it is open it takes every key: Up and Down scroll, OK and Back close. The text moves by transform only.
import { h, setTransform } from '../util/dom.js';
import { createOverlay } from './overlay.js';
import { setParagraphs } from './paragraphs.js';

/**
 * @param {HTMLElement} parent  The screen the panel covers.
 * @param {{ measure?: () => { content: number, view: number } }} [deps]  The text height and the visible height in px.
 */
export function createTextPanel(parent, { measure } = {}) {
  const el = h('div', 'text-panel', parent);
  el.setAttribute('role', 'dialog');
  const view = h('div', 'text-panel-view', el);
  const body = h('div', 'text-panel-body', view);
  const size = measure || (() => ({ content: body.offsetHeight || 0, view: view.offsetHeight || 0 }));
  const overlay = createOverlay(el);
  let offset = 0;

  const move = by => {
    const { content, view: shown } = size();
    offset = Math.max(0, Math.min(Math.max(0, content - shown), offset + by));
    setTransform(body, 'translateY(' + -offset + 'px)');
  };

  return {
    el,
    get isOpen() {
      return overlay.isOpen;
    },
    /** Shows the text from its start. */
    open(text) {
      setParagraphs(body, text);
      offset = 0;
      setTransform(body, 'translateY(0px)');
      overlay.open();
    },
    /** Handles every key while open. Returns true. */
    onKey(action) {
      if (action === 'down') move(STEP);
      else if (action === 'up') move(-STEP);
      else if (action === 'enter' || action === 'back') overlay.close();
      return true;
    },
  };
}

const STEP = 432; // half of the 864 px panel
