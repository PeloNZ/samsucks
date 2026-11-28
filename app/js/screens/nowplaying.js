// Now-playing (layout A): the cover, what plays, the buttons and the Up next list. Reads and drives the music session.
import { h, setText, toggleClass } from '../util/dom.js';
import { useAmbience } from '../ui/backdrop.js';
import { session } from '../session.js';
import { music } from '../music/session.js';

const COVER = 600;
const LABELS = ['Previous', 'Pause', 'Next'];

export function NowPlayingScreen() {
  const el = h('div', 'screen nowplaying');
  const ambience = useAmbience();
  const cover = h('img', 'np-cover', el);
  const info = h('div', 'np-info', el);
  const from = h('div', 'np-from', info);
  const title = h('h1', 'np-title', info);
  const meta = h('div', 'np-meta', info);
  const buttons = h('div', 'np-buttons', info);
  const buttonEls = LABELS.map(label => {
    const b = h('div', 'btn np-button', buttons);
    b.setAttribute('role', 'button');
    b.setAttribute('aria-label', label);
    b.textContent = label;
    return b;
  });

  let button = 1; // 0 Previous, 1 Play/Pause, 2 Next
  let coverPath = '';

  function render() {
    const item = music.current();
    if (!item) return;
    const path = item.parentThumb || item.thumb;
    if (path !== coverPath) {
      coverPath = path;
      cover.src = session.server.image(path, COVER, COVER);
    }
    const album = music.source();
    setText(from, 'Playing from ' + (album && album.title));
    setText(title, item.title);
    setText(meta, item.grandparentTitle + ' · ' + item.parentTitle + (item.parentYear ? ' (' + item.parentYear + ')' : ''));
    const label = music.state() === 'paused' ? 'Play' : 'Pause';
    buttonEls[1].setAttribute('aria-label', label);
    setText(buttonEls[1], label);
    buttonEls.forEach((b, i) => toggleClass(b, 'focus', i === button));
  }
  render();

  const off = music.onChange(render);

  return {
    el,
    name: 'nowplaying',
    ambience,
    destroy: off,
    onKey(action) {
      switch (action) {
        case 'left':
          button = Math.max(0, button - 1);
          break;
        case 'right':
          button = Math.min(2, button + 1);
          break;
        case 'up':
        case 'down':
          break;
        case 'enter':
          if (button === 0) music.previous();
          else if (button === 1) {
            if (music.state() === 'paused') music.resume();
            else music.pause();
          } else music.next();
          return true;
        default:
          return false;
      }
      render();
      return true;
    },
  };
}
