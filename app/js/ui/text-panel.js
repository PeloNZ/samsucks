// A full-text overlay: long text (an artist bio, an album review) that scrolls with Up and Down.
// While it is open it takes every key: Up and Down scroll, OK and Back close. The text moves by transform only.
import { h, setText, setTransform, toggleClass } from '../util/dom.js';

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
  let open = false;
  let offset = 0;

  const move = by => {
    const { content, view: shown } = size();
    offset = Math.max(0, Math.min(Math.max(0, content - shown), offset + by));
    setTransform(body, 'translateY(' + -offset + 'px)');
  };
  const close = () => {
    open = false;
    toggleClass(el, 'open', false);
  };

  return {
    el,
    get isOpen() {
      return open;
    },
    /** Shows the text from its start. */
    open(text) {
      setText(body, text);
      offset = 0;
      setTransform(body, 'translateY(0px)');
      open = true;
      toggleClass(el, 'open', true);
    },
    /** Handles every key while open. Returns true. */
    onKey(action) {
      if (action === 'down') move(STEP);
      else if (action === 'up') move(-STEP);
      else if (action === 'enter' || action === 'back') close();
      return true;
    },
  };
}

const STEP = 432; // half of the 864 px panel
