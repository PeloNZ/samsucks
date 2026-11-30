// The head of the album and playlist pages: the cover, the title, the line under it, and the Play and Shuffle buttons.
import { h, setHtml, setText, toggleClass } from '../util/dom.js';
import { iconButton, pauseBars, playArrow, shuffle as shuffleIcon } from './icons.js';

const COVER = 600;

/** Shows Pause on a Play-style button while `playing` is true, else its own label and icon. */
export function showPlayButton(button, playing, label = 'Play', icon = playArrow) {
  button.setAttribute('aria-label', playing ? 'Pause' : label);
  setHtml(button, playing ? pauseBars : icon);
}

/**
 * @param {HTMLElement} parent  The page.
 * @param {{ image(path: string, w: number, h: number): string }} server
 */
export function createHead(parent, server) {
  const cover = h('img', 'album-cover', parent);
  const info = h('div', 'album-info', parent);
  const title = h('h1', 'album-title', info);
  const meta = h('div', 'album-meta', info);
  const buttons = h('div', 'album-buttons', info);
  const play = iconButton(buttons, 'album-button', 'Play', playArrow);
  const shuffle = iconButton(buttons, 'album-button', 'Shuffle', shuffleIcon);
  return {
    /** Where the track list goes. */
    info,
    /** @param {{ cover: string, title: string, meta: string }} header */
    set(header) {
      cover.src = server.image(header.cover, COVER, COVER);
      setText(title, header.title);
      setText(meta, header.meta);
    },
    /** Shows Pause on the Play button while `playing` is true, Play otherwise. */
    setPlaying(playing) {
      showPlayButton(play, playing);
    },
    /** Marks one button as focused: 0 Play, 1 Shuffle, -1 none. */
    setFocus(button) {
      toggleClass(play, 'focus', button === 0);
      toggleClass(shuffle, 'focus', button === 1);
    },
  };
}
