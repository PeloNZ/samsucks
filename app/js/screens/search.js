// Search across the server. Focusing the input brings up Samsung's on-screen
// keyboard; results update as you type.
import { h, setText, setTransform } from '../util/dom.js';
import { Row } from '../ui/row.js';
import { session } from '../session.js';
import { openItem, playItem } from '../nav.js';
import { error } from '../util/log.js';
import * as icons from '../ui/icons.js';
import { useAmbience } from '../ui/backdrop.js';
import { registry } from '../features/index.js';
import { music } from '../music/session.js';

const IME_DONE = 65376;
const IME_CANCEL = 65385;

export function SearchScreen() {
  const el = h('div', 'screen search');
  const ambience = useAmbience();
  const bar = h('div', 'search-bar', el);
  const icon = h('div', 'search-icon', bar);
  icon.innerHTML = icons.search;
  const input = h('input', 'search-input', bar);
  input.type = 'text';
  input.placeholder = 'Search movies, shows and music';
  input.setAttribute('autocomplete', 'off');
  const status = h('div', 'search-status', el);
  const clip = h('div', 'search-rows', el);
  const track = h('div', 'rows-track', clip);

  let rows = [];
  let rowIndex = -1; // -1 = input
  let timer = 0;
  let query = '';
  let generation = 0;

  async function run(q) {
    query = q;
    const gen = ++generation;
    if (q.length < 2) {
      setRows([]);
      setText(status, '');
      return;
    }
    setText(status, 'Searching…');
    try {
      const hubs = await session.server.search(q);
      if (gen !== generation) return;
      setRows(hubs);
      setText(status, hubs.length ? '' : 'Nothing found for “' + q + '”');
    } catch (e) {
      error('search failed', e);
      setText(status, 'Search failed');
    }
  }

  function setRows(hubs) {
    track.innerHTML = '';
    let y = 0;
    rows = hubs.map(hub => {
      const row = new Row({
        title: hub.title,
        kind: (registry.type(hub.type) || {}).rowKind || 'poster',
        caption: true,
        items: hub.Metadata,
        onSelect: item => openItem(item),
      });
      setTransform(row.el, 'translateY(' + y + 'px)');
      row.y = y;
      y += row.height;
      track.appendChild(row.el);
      return row;
    });
    if (rowIndex >= rows.length) rowIndex = rows.length - 1;
    render();
  }

  function render() {
    rows.forEach((r, i) => r.setActive(i === rowIndex));
    el.classList.toggle('in-input', rowIndex < 0);
    const y = rowIndex > 0 ? rows[rowIndex].y : 0;
    setTransform(track, 'translateY(' + -y + 'px)');
  }

  function focusInput() {
    rowIndex = -1;
    render();
    input.focus();
  }

  // The screen listens until it is destroyed, also while hidden under another screen, so the album marks are right on return.
  const off = music.onChange(() => rows.forEach(r => r.markPlaying()));

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => run(input.value.trim()), 350);
  });
  input.addEventListener('keydown', e => {
    if (e.keyCode === IME_DONE || e.keyCode === 13) {
      input.blur();
      run(input.value.trim());
      if (rows.length) {
        rowIndex = 0;
        render();
      }
    } else if (e.keyCode === IME_CANCEL) {
      input.blur();
    }
  });

  return {
    el,
    name: 'search',
    ambience,
    onShow() {
      if (rowIndex < 0) setTimeout(focusInput, 50);
    },
    onHide() {
      input.blur();
    },
    onKey(action) {
      if (rowIndex < 0) {
        if (action === 'down' && rows.length) {
          input.blur();
          rowIndex = 0;
          render();
          return true;
        }
        if (action === 'enter') {
          input.focus();
          return true;
        }
        if (action === 'back') {
          input.blur();
          return false;
        }
        return action !== 'up' && action !== 'play' && action !== 'playpause'; // Up goes to the chip and Play resumes the stored queue (app.js)
      }
      const row = rows[rowIndex];
      switch (action) {
        case 'left':
          row.move(-1);
          return true;
        case 'right':
          row.move(1);
          return true;
        case 'up':
          if (rowIndex === 0) focusInput();
          else {
            rowIndex--;
            render();
          }
          return true;
        case 'down':
          if (rowIndex < rows.length - 1) {
            rowIndex++;
            render();
          }
          return true;
        case 'enter':
          row.select();
          return true;
        case 'play':
        case 'playpause':
          if (!row.current()) return false;
          playItem(row.current());
          return true;
        case 'back':
          focusInput();
          return true;
      }
      return false;
    },
    destroy() {
      off();
      clearTimeout(timer);
      generation++;
    },
  };
}
