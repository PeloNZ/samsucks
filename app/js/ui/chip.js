// The chip: one element at the top right of the music pages that shows what plays. Enter on it opens now-playing.

const joinParts = parts => parts.filter(Boolean).join(' · ');

/**
 * The chip text for a track and a playback state; empty when nothing plays, which hides the chip.
 * @param {{ title?: string, grandparentTitle?: string } | null} track
 * @param {'playing' | 'paused' | 'stopped'} state
 */
export function chipText(track, state) {
  if (!track) return '';
  return (state === 'paused' ? '❚❚ ' : '♪ ') + joinParts([track.title, track.grandparentTitle]);
}
