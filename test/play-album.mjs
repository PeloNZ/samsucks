// Test helper: plays an album through the music session. The fake server answers a one-track queue from that album;
// every other request goes to the fetch the test installed.
import { readFileSync } from 'node:fs';

const fixture = name => readFileSync(new URL('./fixtures/music/' + name, import.meta.url), 'utf8');
const TRACK = JSON.parse(fixture('play-queue-album.json')).MediaContainer.Metadata[0];

/**
 * @param {{ play: (source: any) => Promise<void> }} music
 * @param {string} albumKey
 */
export async function playAlbum(music, albumKey) {
  const other = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    if (init.method === 'POST' && u.pathname === '/playQueues') {
      const item = { ...TRACK, parentRatingKey: albumKey };
      const mc = { playQueueID: 77, playQueueSelectedItemID: item.playQueueItemID, playQueueTotalCount: 1, Metadata: [item] };
      return { ok: true, text: async () => JSON.stringify({ MediaContainer: mc }) };
    }
    if (u.pathname === '/audio/:/transcode/universal/decision')
      return { ok: true, text: async () => fixture('transcode-decision-ok.json') };
    if (u.pathname.startsWith('/:/') || u.pathname.startsWith('/audio/')) return { ok: true, text: async () => '' };
    return other(url, init);
  };
  try {
    await music.play({ kind: 'album', item: { ratingKey: albumKey, type: 'album', title: 'x' } });
  } finally {
    globalThis.fetch = other;
  }
}
