// The playlist page: a playlist's cover, title, tracks and numbering, with focus on Play and no right column.
// Play, Shuffle and Enter on a track start the music session and keep the page on top; the playing track's row has a marker.
import { createHead } from '../ui/track-head.js';
import { createTrackList } from '../ui/track-list.js';
import { useAmbience } from '../ui/backdrop.js';
import { h } from '../util/dom.js';
import { trackCount } from '../util/format.js';
import { session } from '../session.js';
import { music } from '../music/session.js';
import { playMusic, pressPlay } from '../nav.js';
import { error } from '../util/log.js';

/** The playlist page: tracks from any albums, numbered by place, each with its artist. */
export function PlaylistScreen(playlist) {
  const el = h('div', 'screen album');
  const ambience = useAmbience();
  const head = createHead(el, session.server);
  head.set({ cover: playlist.composite || playlist.thumb, title: playlist.title, meta: trackCount(playlist.leafCount || 0) });
  const list = createTrackList(head.info, {
    number: (_t, i) => i + 1,
    credit: t => t.grandparentTitle || '',
    isPlaying: t => {
      const now = music.current();
      const from = music.source();
      return !!now && !!from && from.kind === 'playlist' && from.item.ratingKey === playlist.ratingKey && now.ratingKey === t.ratingKey;
    },
  });
  let zone = 'buttons'; // 'buttons' or 'list'
  let button = 0; // 0 Play, 1 Shuffle

  function render() {
    head.setFocus(zone === 'buttons' ? button : -1);
    list.setActive(zone === 'list');
  }
  // The Play button shows Pause while this playlist is the music source and not paused.
  const showPlayState = () => head.setPlaying(music.isSource('playlist', playlist.ratingKey) && music.state() !== 'paused');
  render();
  showPlayState();

  async function load() {
    try {
      list.setTracks(await session.server.playlistItems(playlist.ratingKey));
      render();
    } catch (e) {
      error('playlist load failed', playlist.title, e);
    }
  }
  load();

  // The page listens until it is destroyed, also while hidden under another screen, so the marker is right on return.
  const off = music.onChange(() => {
    list.markPlaying();
    showPlayState();
  });
  const start = source => playMusic(Object.assign({ kind: 'playlist', item: playlist }, source));

  return {
    el,
    name: 'playlist',
    ambience,
    destroy: off,
    onKey(action) {
      if (zone === 'buttons') {
        switch (action) {
          case 'left':
          case 'right':
            button = action === 'left' ? 0 : 1;
            break;
          case 'down':
            if (list.count) zone = 'list';
            break;
          case 'enter':
            if (button === 1) start({ shuffle: true });
            else pressPlay({ kind: 'playlist', item: playlist });
            return true;
          default:
            return false;
        }
        render();
        return true;
      }
      switch (action) {
        case 'up':
          if (!list.up()) {
            zone = 'buttons';
            button = 0;
          }
          break;
        case 'down':
          list.down();
          break;
        case 'left':
        case 'right':
          break;
        case 'enter':
          start({ track: list.current });
          return true;
        default:
          return false;
      }
      render();
      return true;
    },
  };
}
