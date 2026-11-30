// Name comparison shared by the music pages.

/** The key two names compare by: lower case, one space between words, no leading "the ". */
export const nameKey = name => name.toLowerCase().replace(/\s+/g, ' ').trim().replace(/^the /, '');

/** True when two names are the same artist by `nameKey`. */
export const sameName = (a, b) => nameKey(a) === nameKey(b);
