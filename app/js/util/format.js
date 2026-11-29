export function duration(ms) {
  if (!ms) return '';
  const min = Math.round(ms / 60000);
  if (min < 60) return min + 'm';
  return Math.floor(min / 60) + 'h ' + (min % 60) + 'm';
}

// Two digits. Not padStart: Chromium 56 lacks it.
export const pad = n => (n < 10 ? '0' : '') + n;

export function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return (hh ? hh + ':' + pad(mm) : mm) + ':' + pad(ss);
}

/** "1 track", "12 tracks". */
export const trackCount = n => n + (n === 1 ? ' track' : ' tracks');

export function episodeLabel(item) {
  if (item.type !== 'episode') return '';
  return 'S' + (item.parentIndex || 0) + ' · E' + (item.index || 0);
}

/**
 * The number slot of an Up next row. An album queue shows the track's own number, `2-03` (disc, track) when the album has
 * more than one disc, and nothing when the track has no number. Any other queue shows `position`.
 * @param {{ index?: number, parentIndex?: number }} item
 * @param {string | null | undefined} kind what the queue was made from
 * @param {boolean} multiDisc
 * @param {number} [position] the row's place in the list
 * @returns {string}
 */
export function trackLabel(item, kind, multiDisc, position) {
  if (kind !== 'album') return String(position);
  if (!item.index) return '';
  if (!multiDisc) return String(item.index);
  return (item.parentIndex || 1) + '-' + String(item.index).padStart(2, '0');
}

export function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
