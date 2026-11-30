// The chip: one element at the top right of the music pages that shows what plays. Enter on it opens now-playing.

const joinParts = parts => parts.filter(Boolean).join(' · ');

/**
 * The chip text for a track and a playback state; empty when nothing plays, which hides the chip.
 * @param {{ title?: string, grandparentTitle?: string } | null} track
 * @param {'loading' | 'playing' | 'paused' | 'stopped'} state
 */
export function chipText(track, state) {
  if (!track) return '';
  return (state === 'paused' ? '❚❚ ' : '♪ ') + joinParts([track.title, track.grandparentTitle]);
}

/** The screens the chip shows on: the music pages and the other screens that can open now-playing. */
const PAGES = ['home', 'music', 'album', 'artist', 'playlist', 'search'];

/**
 * Makes the one chip element and adds it to the page. The app calls `refresh` when the top screen changes, `takeUp`
 * with a key no screen took, and `onKey` before the screen with every key.
 * @param {object} deps
 * @param {{ current: () => any, state: () => 'loading' | 'playing' | 'paused' | 'stopped', resumable: () => any, notice: () => string, onChange: (fn: () => void) => () => void }} deps.music
 * @param {() => string} deps.topName  The name of the top screen.
 * @param {() => void} deps.open  Opens now-playing; with nothing playing, resumes the stored queue first.
 * @param {Document} deps.doc
 */
export function createChip({ music, topName, open, doc }) {
  const el = doc.createElement('div');
  el.className = 'chip hidden';
  el.setAttribute('role', 'button');
  doc.body.appendChild(el);
  let shown = false;
  let focused = false;

  function setFocus(on) {
    focused = on;
    el.classList.toggle('focus', on);
    // While the chip has focus, the page's own focus mark dims (app.css).
    doc.documentElement.classList.toggle('chip-focus', on);
  }

  // What plays now; with nothing playing, the message after playback errors, else the stored queue's track, paused.
  const textNow = () =>
    music.current() ? chipText(music.current(), music.state()) : music.notice() || chipText(music.resumable(), 'paused');

  function write(text) {
    if (el.textContent === text) return;
    el.textContent = text;
    el.setAttribute('aria-label', text ? 'Now playing: ' + text.slice(text.indexOf(' ') + 1) : '');
  }

  function refresh() {
    const text = textNow();
    shown = text !== '' && PAGES.indexOf(topName()) >= 0;
    write(text);
    el.classList.toggle('hidden', !shown);
    doc.documentElement.classList.toggle('chip-shown', shown); // the Home top bar makes room (app.css)
    if (focused) setFocus(false); // a new screen or a stop takes focus back to the page
  }

  music.onChange(() => {
    if (focused && music.current()) return write(textNow());
    refresh();
  });
  refresh();

  return {
    el,
    refresh,
    /** @param {string} action  A key the top screen did not take. Up moves focus to the chip when it shows. */
    takeUp(action) {
      if (action !== 'up' || !shown) return false;
      const active = /** @type {any} */ (doc).activeElement;
      if (active && active.blur) active.blur(); // a text input lets go of the keys
      setFocus(true);
      return true;
    },
    /** @param {string} action */
    onKey(action) {
      if (!focused) return false;
      switch (action) {
        case 'enter':
          setFocus(false);
          open();
          return true;
        case 'down':
        case 'back':
          setFocus(false);
          return true;
        case 'up':
        case 'left':
        case 'right':
          return true;
        default:
          return false;
      }
    },
  };
}
