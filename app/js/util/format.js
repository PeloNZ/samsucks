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
 * A track's number on its album: `3`, or `2-03` (disc, two-digit track) on a multi-disc album. '' when it has none.
 * @param {{ index?: number, parentIndex?: number }} item
 * @param {boolean} multiDisc
 * @returns {string}
 */
export function trackLabel(item, multiDisc) {
  if (!item.index) return '';
  return multiDisc ? (item.parentIndex || 1) + '-' + pad(item.index) : String(item.index);
}

/**
 * An album has more than one disc when any of its tracks is on a disc other than 1.
 * @param {Array<{ parentIndex?: number }>} tracks
 */
export const isMultiDisc = tracks => tracks.some(t => !!t.parentIndex && t.parentIndex !== 1);

export function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
