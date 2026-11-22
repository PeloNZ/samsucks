// Pure playback policy: direct play or HLS. No DOM, no network.

const TEXT_SUBS = { srt: 1, subrip: 1, ass: 1, ssa: 1, mov_text: 1, vtt: 1, webvtt: 1, smi: 1 };

/**
 * Streams of one type in a Plex media part.
 * @param {any} part
 * @param {number} type  1 video, 2 audio, 3 subtitle.
 * @returns {any[]}
 */
export function streamsOf(part, type) {
  return ((part && part.Stream) || []).filter(s => s.streamType === type);
}

/**
 * A text subtitle inside the file: AVPlay draws it.
 * @param {any} sub
 */
export function isEmbeddedText(sub) {
  return !!sub && sub.index != null && !sub.key && !!TEXT_SUBS[sub.codec];
}

/**
 * An external .srt/.ass/.vtt file: the app fetches and draws it.
 * @param {any} sub
 */
export function isSidecarText(sub) {
  return !!sub && !!sub.key && !!TEXT_SUBS[sub.codec];
}

/**
 * @param {{ media: any, audioStream: any, subStream: any, caps: import('../platform/capabilities.js').Capabilities }} args
 * @returns {'direct' | 'hls'}
 */
export function decideMode({ media, audioStream, subStream, caps }) {
  const level = caps.video[media.videoCodec];
  const videoOk = level === 1 || (level === '4k' && media.videoResolution === '4k');
  const hevcOk = media.videoCodec !== 'hevc' || !!caps.hevcContainers[media.container];
  const directOk = !!caps.containers[media.container] && videoOk && hevcOk && (!audioStream || !!caps.audio[audioStream.codec]);
  const subsOk = !subStream || isEmbeddedText(subStream) || isSidecarText(subStream);
  return directOk && subsOk ? 'direct' : 'hls';
}
