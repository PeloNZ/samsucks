// The artist's About content: the bio and the style and mood chips.

/**
 * An artist has About content when it has a bio, a style or a mood.
 * @param {any} detail  The artist detail.
 */
export const hasAbout = detail => !!detail && !!(detail.summary || (detail.Style || []).length || (detail.Mood || []).length);
