// Plex Media Server API, scoped to the features this client uses.
import { registry } from '../features/index.js';
import { request, withQuery, identity } from './client.js';
import { sameName } from '../util/names.js';

// Keep the hubs some feature declares (`accepts`, from the registry). A mixed hub loses items whose type is no declared
// hub type; a hub left empty is dropped.
function keepHubs(hubs, accepts = registry.acceptsHub) {
  const kept = [];
  for (const hub of hubs || []) {
    if (!(hub.size > 0 && hub.Metadata && accepts(hub))) continue;
    if (hub.type !== 'mixed') {
      kept.push(hub);
      continue;
    }
    const Metadata = hub.Metadata.filter(m => accepts(m));
    if (Metadata.length) kept.push({ ...hub, Metadata, size: Metadata.length });
  }
  return kept;
}

export class Server {
  constructor({ uri, token, name, id }) {
    this.uri = uri;
    this.token = token;
    this.name = name;
    this.id = id;
    this.cache = new Map();
    this.styleAlbums = new Map();
  }

  /**
   * @param {string} path
   * @param {Record<string, any>} [params]
   * @param {{ maxAge?: number }} [options]
   */
  async get(path, params, { maxAge = 0 } = {}) {
    const key = withQuery(path, params);
    if (maxAge) {
      const hit = this.cache.get(key);
      if (hit && Date.now() - hit.t < maxAge) return hit.data;
    }
    const json = await request(this.uri + path, { token: this.token, params });
    const data = json.MediaContainer || json;
    if (maxAge) this.cache.set(key, { t: Date.now(), data });
    return data;
  }

  // Posters/backdrops resized (and optionally blurred) by the server, so the TV
  // only ever downloads and decodes pixels it actually shows.
  image(path, width, height, { blur = 0, quality = 85, format = 'jpeg' } = {}) {
    if (!path) return '';
    return withQuery(this.uri + '/photo/:/transcode', {
      width,
      height,
      minSize: 1,
      upscale: 1,
      blur: blur || undefined,
      quality,
      format,
      url: path,
      'X-Plex-Token': this.token,
    });
  }

  url(path, params) {
    return withQuery(this.uri + path, Object.assign({ 'X-Plex-Token': this.token }, params));
  }

  /**
   * Makes an audio play queue on the server (`POST /playQueues`). The answer holds a window of items around the selected one.
   * @param {{ uri?: string, playlistID?: string, key?: string, shuffle?: boolean }} source  `uri` or `playlistID` names what to play; `key` selects the first item; `shuffle` starts it shuffled.
   */
  async createPlayQueue({ uri, playlistID, key, shuffle }) {
    const json = await request(this.uri + '/playQueues', {
      method: 'POST',
      token: this.token,
      params: { type: 'audio', uri, playlistID, key, shuffle: shuffle ? 1 : undefined },
    });
    return json.MediaContainer || json;
  }

  /**
   * A window of a play queue: up to `window` items on each side of the item `center`, or of the selected item without `center`.
   * @param {number} id
   * @param {{ window: number, center?: number }} at
   */
  playQueue(id, { window, center }) {
    return this.get('/playQueues/' + id, { window, center });
  }

  /**
   * Shuffles (`'shuffle'`) or unshuffles (`'unshuffle'`) a play queue, or selects its first item again (`'reset'`).
   * Shuffle and unshuffle answer a window around the selected item; reset answers no items.
   * @param {number} id
   * @param {'shuffle' | 'unshuffle' | 'reset'} action
   */
  async changePlayQueue(id, action) {
    const json = await request(this.uri + '/playQueues/' + id + '/' + action, { method: 'PUT', token: this.token });
    return json.MediaContainer || json;
  }

  /**
   * The letter index of a section: how many items start with each first character, in A–Z order.
   * @param {string} sectionKey
   * @param {number|string} type  Plex item type of the listed items.
   * @returns {Promise<{ title: string, size: number }[]>}
   */
  async firstCharacters(sectionKey, type) {
    const mc = await this.get('/library/sections/' + sectionKey + '/firstCharacter', { type });
    return (mc.Directory || []).map(d => ({ title: d.title, size: d.size }));
  }

  async sections() {
    const mc = await this.get('/library/sections', null, { maxAge: 300000 });
    return (mc.Directory || []).filter(d => registry.acceptsSection(d));
  }

  async hubs() {
    const mc = await this.get('/hubs', { count: 24, includeExternalMedia: 0 });
    return keepHubs(mc.Hub);
  }

  /**
   * @param {string} sectionId
   * @param {{ stations?: boolean }} [options]  `stations` adds `includeStations=1`, the only way to get the station hub
   *   (unofficial; probe.md rows 10 and 11).
   */
  async sectionHubs(sectionId, { stations = false } = {}) {
    const mc = await this.get('/hubs/sections/' + sectionId, { count: 24, includeStations: stations ? 1 : undefined });
    // The section's own screen shows these, so no feature has to declare their hub type.
    return (mc.Hub || []).filter(hub => hub.size > 0 && hub.Metadata);
  }

  /**
   * @param {string|number} sectionId
   * @param {number} start
   * @param {number} size
   * @param {{ sort?: string, type?: number|string, [filter: string]: string|number|boolean|undefined }} [options]  `sort`, `type`, then any query filters
   */
  async items(sectionId, start, size, { sort = 'titleSort', type, ...filters } = {}) {
    const mc = await this.get('/library/sections/' + sectionId + '/all', {
      sort,
      type,
      ...filters,
      'X-Plex-Container-Start': start,
      'X-Plex-Container-Size': size,
      // Grid pages skip what tiles never show: 288 KB -> 171 KB per 140 movies,
      // and JSON.parse of a page dropped from ~50 ms on a 2018 TV. The detail
      // and player screens fetch full metadata. (Plex ignores Image here.)
      excludeFields: 'summary,tagline,guid,ratingImage,audienceRatingImage',
      excludeElements: 'Media,Writer,Country',
    });
    return { total: mc.totalSize != null ? mc.totalSize : mc.size, items: mc.Metadata || [] };
  }

  /**
   * The values one filter offers in one section, for the active user.
   * @param {string|number} sectionId
   * @param {string} filterId  A filter id the section's registry entry lists, such as 'genre', 'decade' or 'country'.
   * @param {number} [type]  The listed item type, for a section that lists more than one: album genres differ from artist genres.
   * @returns {Promise<{ key: string, title: string }[]>}
   */
  async filterValues(sectionId, filterId, type) {
    const mc = await this.get('/library/sections/' + sectionId + '/' + filterId, type ? { type } : undefined);
    return (mc.Directory || []).map(d => ({ key: String(d.key), title: d.title }));
  }

  /**
   * The library artist with this name in a music section, or null. `title` matches a substring, so the name compare picks
   * from the answers. A leading "The " is dropped from the search: the library name often lacks it.
   * @param {string|number} sectionId
   * @param {string} name
   */
  async artistByName(sectionId, name) {
    const title = name.replace(/^the /i, '');
    // `title` matches a substring, so the exact name can sort after other matches: read pages of 50 until it shows or they run out.
    for (let start = 0; ; start += 50) {
      const { total, items } = await this.items(sectionId, start, 50, { type: 8, title });
      const found = items.find(a => sameName(a.title, name));
      if (found) return found;
      if (!items.length || start + 50 >= total) return null;
    }
  }

  /**
   * The first 100 albums with one style: `GET /library/sections/{id}/all?type=9&style={styleId}`. One call per section and style for the life of the server object.
   * @param {string|number} sectionId
   * @param {string|number} styleId
   * @returns {Promise<any[]>}
   */
  albumsWithStyle(sectionId, styleId) {
    const key = sectionId + ':' + styleId;
    let albums = this.styleAlbums.get(key);
    if (!albums) {
      albums = this.items(sectionId, 0, 100, { type: 9, style: styleId }).then(r => r.items);
      this.styleAlbums.set(key, albums);
      albums.catch(() => this.styleAlbums.delete(key));
    }
    return albums;
  }

  /** An artist with its station: `GET /library/metadata/{id}?includeStations=1`. */
  async artist(ratingKey) {
    return (await this.metadataOf(ratingKey, { includeStations: 1 })).item;
  }

  /** The artists in the library that Plex calls similar to one artist: `GET /library/metadata/{id}/similar`. */
  async similarArtists(ratingKey) {
    const mc = await this.get('/library/metadata/' + ratingKey + '/similar');
    return mc.Metadata || [];
  }

  /**
   * Every album of an artist in a music section, or only those with one tag.
   * @param {string|number} sectionId
   * @param {string|number} artistKey
   * @param {{ format?: string, subformat?: string }} [tag]
   */
  async artistAlbums(sectionId, artistKey, tag = {}) {
    const { items } = await this.items(sectionId, 0, 500, { type: 9, 'artist.id': artistKey, ...tag });
    return items;
  }

  /**
   * The first page (about 20) of an artist's tracks that carry a popularity count, most popular first, one per title.
   * @param {string|number} sectionId
   * @param {string|number} artistKey
   */
  async popularTracks(sectionId, artistKey) {
    const { items } = await this.items(sectionId, 0, 20, {
      type: 10,
      'artist.id': artistKey,
      sort: 'ratingCount:desc',
      group: 'title',
      'ratingCount>': 1,
    });
    return items;
  }

  /**
   * The first 100 tracks the user played, most played first. A song on several albums comes back once per album.
   * @param {string|number} sectionId
   * @param {string|number} artistKey
   */
  async mostPlayedTracks(sectionId, artistKey) {
    const { items } = await this.items(sectionId, 0, 100, {
      type: 10,
      'artist.id': artistKey,
      sort: 'viewCount:desc',
      'viewCount>': 1,
    });
    return items;
  }

  /**
   * `GET /library/metadata/{id}` with a query.
   * @returns {Promise<{ mc: any, item: any }>}  The container and its first item.
   */
  async metadataOf(ratingKey, query) {
    const mc = await this.get('/library/metadata/' + ratingKey, query);
    return { mc, item: (mc.Metadata || [])[0] };
  }

  async metadata(ratingKey) {
    const { mc, item } = await this.metadataOf(ratingKey, { includeOnDeck: 1, includeExtras: 0 });
    if (item && mc.OnDeck && mc.OnDeck.Metadata) item.onDeck = mc.OnDeck.Metadata[0];
    return item;
  }

  /**
   * One page of the audio playlists on the server, every section.
   * @param {number} start
   * @param {number} size
   */
  async playlists(start, size) {
    const mc = await this.get('/playlists', { playlistType: 'audio', 'X-Plex-Container-Start': start, 'X-Plex-Container-Size': size });
    return { total: mc.totalSize != null ? mc.totalSize : mc.size, items: mc.Metadata || [] };
  }

  /** The tracks of a playlist, in playlist order. */
  async playlistItems(ratingKey) {
    const mc = await this.get('/playlists/' + ratingKey + '/items');
    return mc.Metadata || [];
  }

  async children(ratingKey) {
    const mc = await this.get('/library/metadata/' + ratingKey + '/children', { excludeAllLeaves: 1 });
    return mc.Metadata || [];
  }

  async search(q) {
    const mc = await this.get('/hubs/search', { query: q, limit: 30, includeCollections: 0 });
    return keepHubs(mc.Hub, registry.acceptsSearchHub);
  }

  // A timeline report or a scrobble that fails never throws: playback goes on without it.
  timeline(params) {
    return request(this.uri + '/:/timeline', { method: 'POST', token: this.token, params, timeout: 8000 }).catch(() => {});
  }

  scrobble(ratingKey) {
    return request(this.uri + '/:/scrobble', {
      method: 'PUT',
      token: this.token,
      params: { identifier: 'com.plexapp.plugins.library', key: ratingKey },
    });
  }

  /**
   * Sets the user's rating of an item: 0 to 10, two per star (`PUT /:/rate`).
   * @param {string} ratingKey
   * @param {number} rating
   */
  rate(ratingKey, rating) {
    return request(this.uri + '/:/rate', {
      method: 'PUT',
      token: this.token,
      params: { identifier: 'com.plexapp.plugins.library', key: ratingKey, rating },
    });
  }

  unscrobble(ratingKey) {
    return request(this.uri + '/:/unscrobble', {
      token: this.token,
      params: { identifier: 'com.plexapp.plugins.library', key: ratingKey },
    });
  }

  /**
   * @typedef {object} TranscodeOptions
   * @property {string} [session]
   * @property {number} [offsetMs]
   * @property {number} [mediaIndex]
   * @property {number} [maxBitrate]
   * @property {string} [resolution]
   * @property {string|number} [audioStreamID]
   * @property {string|number} [subtitleStreamID]
   */

  /**
   * HLS URL for content the TV can't direct play. Video is passed through when
   * possible; only the audio (e.g. DTS) or container gets converted.
   * @param {any} item
   * @param {TranscodeOptions} [options]
   */
  transcodeUrl(
    item,
    { session, offsetMs = 0, mediaIndex = 0, maxBitrate = 40000, resolution = '3840x2160', audioStreamID, subtitleStreamID } = {},
  ) {
    const extra = [
      'add-transcode-target(type=videoProfile&context=streaming&protocol=hls&container=mpegts&videoCodec=h264,hevc&audioCodec=aac,ac3,eac3)',
      'add-direct-play-profile(type=videoProfile&container=mp4,mkv&videoCodec=h264,hevc&audioCodec=aac,ac3,eac3)',
    ].join('+');
    return withQuery(
      this.uri + '/video/:/transcode/universal/start.m3u8',
      Object.assign({}, identity(), {
        path: '/library/metadata/' + item.ratingKey,
        mediaIndex,
        partIndex: 0,
        protocol: 'hls',
        fastSeek: 1,
        directPlay: 0,
        directStream: 1,
        directStreamAudio: 1,
        offset: Math.floor(offsetMs / 1000),
        videoQuality: 100,
        videoResolution: resolution,
        maxVideoBitrate: maxBitrate,
        subtitles: subtitleStreamID ? 'burn' : 'none',
        subtitleSize: 100,
        audioBoost: 100,
        location: 'lan',
        copyts: 1,
        session,
        'X-Plex-Session-Identifier': session,
        'X-Plex-Client-Profile-Extra': extra,
        'X-Plex-Token': this.token,
      }),
    );
  }

  /**
   * HLS URL ready to open. PMS 1.42+ rejects start.m3u8 unless a decision was made
   * for the session first, so this runs /decision and throws when the server refuses.
   * @param {any} item
   * @param {TranscodeOptions} [options]
   * @returns {Promise<string>}
   */
  async startTranscode(item, options) {
    const url = this.transcodeUrl(item, options);
    const decision = await request(url.replace('/start.m3u8', '/decision'));
    const mc = decision.MediaContainer || {};
    if (mc.generalDecisionCode && mc.generalDecisionCode >= 2000)
      throw new Error(mc.generalDecisionText || 'Server refused to convert this file');
    return url;
  }

  /**
   * An mp3 stream of a music track the device cannot play, ready to open. PMS answers `start.mp3` only after a
   * `/decision` for the same session (probe.md rows 24 to 26), so this runs the decision first and throws when the
   * server refuses.
   * @param {{ ratingKey: string }} item
   * @param {string} session  A new id for this transcode.
   * @returns {Promise<string>}
   */
  async startMusicTranscode(item, session) {
    const url = withQuery(
      this.uri + '/audio/:/transcode/universal/start.mp3',
      Object.assign({}, identity(), {
        path: '/library/metadata/' + item.ratingKey,
        protocol: 'http',
        directPlay: 0,
        directStream: 1,
        session,
        'X-Plex-Session-Identifier': session,
        'X-Plex-Client-Profile-Extra':
          'add-transcode-target(type=musicProfile&context=streaming&protocol=http&container=mp3&audioCodec=mp3)',
        'X-Plex-Token': this.token,
      }),
    );
    const decision = await request(url.replace('/start.mp3', '/decision'));
    const mc = decision.MediaContainer || {};
    if (mc.generalDecisionCode && mc.generalDecisionCode >= 2000)
      throw new Error(mc.generalDecisionText || 'Server refused to convert this track');
    return url;
  }

  /**
   * Ends a music transcode on the server. A failure is logged by the caller's catch and changes nothing.
   * @param {string} session
   */
  stopMusicTranscode(session) {
    return request(this.uri + '/audio/:/transcode/universal/stop', { token: this.token, params: { session } });
  }

  /**
   * Text of an external subtitle file.
   * @param {string} key  Stream key from Plex.
   * @returns {Promise<string>}
   */
  async sidecarText(key) {
    const res = await fetch(this.url(key, { encoding: 'utf-8' }));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.text();
  }

  // Selected audio/subtitle streams are stored per part on the server.
  selectStreams(partId, { audioStreamID, subtitleStreamID }) {
    return request(this.uri + '/library/parts/' + partId, {
      method: 'PUT',
      token: this.token,
      params: { audioStreamID, subtitleStreamID, allParts: 1 },
    }).catch(() => {});
  }

  stopTranscode(session) {
    return request(this.uri + '/video/:/transcode/universal/stop', {
      token: this.token,
      params: { session },
      timeout: 5000,
    }).catch(() => {});
  }
}
