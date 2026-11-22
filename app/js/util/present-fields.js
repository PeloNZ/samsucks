// Pure field rules shared by the presentation defaults and the feature modules.

/** @param {string} kind */
export const isBackdrop = kind => kind === 'hero' || kind === 'detail';
/** @param {string} kind */
export const isLandscape = kind => kind === 'wide' || kind === 'episode';

export const watchedBadge = item => (item.viewCount && !item.viewOffset ? '✓' : '');
export const unwatchedCount = item => {
  const left = item.leafCount - (item.viewedLeafCount || 0);
  return left > 0 ? String(left) : '✓';
};

/** Art path when a feature does not override it. */
export function defaultArt(item, kind) {
  if (isBackdrop(kind)) return item.art || '';
  if (isLandscape(kind)) return item.art || item.thumb || '';
  return item.thumb || '';
}
