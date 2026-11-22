// Just enough XML for plex.tv's switch answer: the attributes of the first element.
// The rest of the body (subscriptions, providers, services) is never read.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** @param {string} s */
function decode(s) {
  return s.replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => ENTITIES[name]);
}

/**
 * Attributes of the root element of an XML document, or null when there is none.
 * @param {string} xml
 * @returns {Record<string, string> | null}
 */
export function rootAttributes(xml) {
  // The first element start tag, with quoted values skipped so a '>' inside one does not end the tag.
  const open = /<([A-Za-z][\w:.-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/.exec(xml);
  if (!open) return null;
  const attrs = {};
  const pair = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  for (let m = pair.exec(open[2]); m; m = pair.exec(open[2])) {
    attrs[m[1]] = decode(m[2] !== undefined ? m[2] : m[3]);
  }
  return attrs;
}
