// Splits a track credit into artist names.
const SEPARATOR = / feat\. | feat | ft\. | featuring | with | vs | & |, | \/ |; /i;

/**
 * The names in a credit, split on the separators. A comma inside a name splits wrongly; that is accepted.
 * @param {string} credit
 * @returns {string[]}
 */
export const splitCredit = credit =>
  credit
    .split(SEPARATOR)
    .map(name => name.trim())
    .filter(Boolean);
