# Music now-playing: full-screen screen and visualiser

Research 2026-11-30. Target: Samsung NU7090 (2018), Tizen 4.0, Chromium 56. The README measurements come from a 2022 Q60B (Tizen 6.5, Chromium 85).

Nothing here ran on a TV. Each claim is marked **verified** (the source was read for this file) or **not verified**. Sources are in the last section; `[n]` points to them. The user said to ignore Plex Pass terms, so this file covers technical facts only.

## Short answer

1. AVPlay gives JS no PCM and no FFT. It has one audio-data call, `setSoundAnalysisListener`: 31 spectrum bands every 30 ms. Samsung marks it deprecated since 2.4 and does not say if Tizen 4.0 TVs still send data. This is the best path, because it keeps AVPlay. Test it first (spike step 4). [1] verified
2. `<audio>` with an `AnalyserNode` is the second path. Samsung lists the Web Audio API as supported on Tizen 4.0 [2] verified. The Web Audio spec makes the source node output silence for a cross-origin file that has no CORS approval [3] verified. Whether PMS sends CORS headers on part URLs is not verified. This path also replaces AVPlay for music, and a `<video>` or `<audio>` start already pauses AVPlay on this TV [8] verified.
3. With no live audio data, two fallbacks work. (a) Plex `GET /library/streams/{streamId}/levels`: one loudness value in dB per 100 ms [4] verified. Whether the user's server answers it is not verified. (b) A fake visualiser driven by the clock. Both fit AVPlay and need no decoding.
4. WebGL 1 is on Samsung's list for Tizen 4.0 [2] verified. WebGL 2 is not on the list [2] verified. The premise "WebGL 2 is absent in Chromium 56" is wrong for desktop Chrome: Chrome 56 shipped WebGL 2 [5] verified. Whether the Tizen 4.0 build exposes it is not verified. Spike step 1 tests it with one line.
5. Butterchurn (the MilkDrop port) needs WebGL 2 in npm `2.6.7` [6] verified. The 3.0 beta needs WebAssembly [6] verified. Chromium 56 has no WebAssembly (not verified; see "Not verified"). Butterchurn is a go only if step 1 returns `webgl2: true`.
6. Draw cost has no TV number for 2018. The only data is the Q60B 2x2 background: a stretched 2D canvas ran at 20 fps, a stretched WebGL canvas at 49 to 50 fps [7] verified. Prefer 32 DOM bars moved by `transform`, or a WebGL 1 canvas at 960x540. Use a 2D canvas last. Step 2 measures all of them.
7. The now-playing screen does not depend on the visualiser. Build the screen first. Add the visualiser behind it as a separate step.

## 1. Audio samples

### 1.1 AVPlay audio data (verified, [1])

| Item | What the Samsung AVPlay page says |
|---|---|
| Audio-data call | `setSoundAnalysisListener(AVPlaySoundAnalysisCallback)`. "Retrieves the audio spectrum analysis result every 30 ms." Meant for "an equalizer effect video or in a PartyTV application". |
| Data | 31 bands (`Bands[14]` to `Bands[18]` "generally have the largest values"). The callback `ongetbandsarray(long[] band)` is documented as "Band Array[32]". The page is inconsistent: 31 or 32 entries. |
| State | Callable only in `IDLE`. In the repo this means after `av.open(url)` and before `prepareAsync()`. |
| Status | "Deprecated : 2.4" on the call, on `unsetSoundAnalysisListener` and on the callback interface. Product: TV, AV, B2B. No `since` line, no privilege line. |
| Example | The page's example scales each band into a bar height with a threshold of 70. The example takes `Math.abs` of each value; the page gives no unit and no range. |
| PCM, samples, FFT, level | None. No listed method of `webapis.avplay` gives sample access. |
| Other audio calls | `enableAudioStream` and `disableAudioStream` switch audio between several player instances. They are not data calls. |
| Other Samsung audio APIs | `tizen.tvaudiocontrol` (volume, mute, output mode, beep sounds; privilege `tv.audio` deprecated since 5.0) [18] verified. The Samsung product API index lists AVPlay and product-info APIs with no sample access [19] verified. Neither gives PCM, spectrum or level data. |

Not verified: that a 2018 TV still sends `ongetbandsarray`. The page lists `Deprecated : 2.4` and `Product : TV`; it does not say "removed".

The current code (`app/js/platform/player.js`, `avplayAudio`) sets only `onstreamcompleted` and `onerror`, and reads the clock with `av.getCurrentTime()`. It does not use `oncurrentplaytime`. Verified in the repo.

### 1.2 `<audio>` + `MediaElementAudioSourceNode` + `AnalyserNode`

| Question | Answer |
|---|---|
| Web Audio on Tizen 4.0? | Samsung's web engine table lists "Web Audio API: Yes" for Tizen 4.0 and for every version from 2.4 up [2] verified. The cell was read after expanding the table's `rowspan` cells; a text copy of the page loses the column alignment. |
| `MediaElementAudioSourceNode` on Tizen? | The table has no row for it. Not verified. |
| `AnalyserNode` methods | `getByteFrequencyData`, `getFloatFrequencyData`, `getByteTimeDomainData`, `getFloatTimeDomainData`, `fftSize` [3] verified. Chromium 56 support is not verified. |
| Does the TV route `<audio>` through a path that gives silent data? | Not verified. No Samsung page says so. Step 5 tests it. |
| CORS | The spec: a `MediaElementAudioSourceNode` "MUST output silence" when the element's resource was fetched as "CORS-cross-origin" [3] verified. Both sound and analyser data go silent. The element needs `crossorigin="anonymous"` and the server must answer with `Access-Control-Allow-Origin`. |
| Does PMS send `Access-Control-Allow-Origin` on part URLs? | Not verified. The Plex OpenAPI spec and its guides never mention CORS [4] verified (searched for `CORS`, `Access-Control`). In-repo evidence: the desktop-browser prototype called PMS API endpoints with `fetch` and worked [20], so API answers pass CORS; part URLs are separate. Step 0 checks them with `curl`. |
| App origin | `app/config.xml` has `<access origin="*" subdomains="true"/>` [10] verified. Whether that makes Chromium treat part URLs as CORS-approved is not verified. |
| AVPlay conflict | A `<video>` that starts while AVPlay audio plays pauses AVPlay for good; `play()` resumes it. Measured on the NU7090 on 2026-11-28 [8] verified. So the analyser path means `<audio>` plays the music and AVPlay does not. |
| Codec cost of that switch | The TV heard `mp3`, `aac`, `flac`, `alac`, `mp2`, `wav`, `aiff` and `ape` through AVPlay [8] verified. No one tested `<audio>` on the TV. `BROWSER_AUDIO_ONLY` in `app/js/platform/capabilities.js` is the desktop list (`mp3`, `aac`, `flac`, `opus`, `vorbis`, WAV); it is not a TV result. ALAC and APE would need a server transcode if `<audio>` cannot play them. Not verified. |
| Gap and seek | The track gap and seek offsets in `tv-spike.md` are AVPlay numbers. An `<audio>` path needs new measurements. |

### 1.3 Fallback: decode the track in JS

- Memory is arithmetic. `decodeAudioData` returns 32-bit float samples, and the Web Audio spec says it resamples the result to the sample rate of the `BaseAudioContext` [3] verified. The decoded size follows the context rate, not the file rate. A 5-minute stereo track is 300 s x 44,100 Hz x 2 channels x 4 bytes = 105.8 MB at 44.1 kHz and 115.2 MB at 48 kHz. A FLAC file of that length is about 25 to 35 MB (an estimate, not a measurement). Chromium 56 behaviour is not verified.
- Samsung's memory guide says "A decoded AudioBuffer can be large; cut the reference when done" and "Close an AudioContext with close() after use" [11] verified. It gives no limit in MB.
- A Samsung forum thread reports `decodeAudioData` taking almost 25 s for a 2.6 MB AAC file on a Tizen 5.5 TV [12] not verified (search snippet; the page does not load as text).
- Fetch cost: the app would download the file twice, once for AVPlay and once for decoding.
- A low-bitrate transcode cuts the download, not the decoded size. The Plex transcode call `GET /{transcodeType}/:/transcode/universal/start.*` takes `musicBitrate` (kbps) and `transcodeType` `music` or `audio` [4] verified. It has no sample-rate parameter [4] verified. To cut memory, decode in short pieces, or decode with a low-rate `OfflineAudioContext` (its rate limits in Chromium 56 are not verified).
- Sync: compute bands per 23 ms window ahead of time, store them, and read the band row for `av.getCurrentTime()` each frame. The data would be about 5 min x 43 rows/s x 32 bands = 413k numbers.
- Verdict: the cost is large for a 2018 TV and no measurement exists. Run step 7 only if steps 4 and 5 fail and the fake visualiser is not enough.

### 1.4 Fallback: server loudness data (no decoding)

All calls are in the Plex OpenAPI spec 1.2.3 [4] verified.

| Need | Call | Fields |
|---|---|---|
| Per-100 ms levels as JSON | `GET /library/streams/{streamId}/levels` (`libraryGetStreamsStreamLevels`). Optional `subsample` (integer: return only that many samples). | `MediaContainer.totalSamples` (string), `MediaContainer.Level[]`, each `{ v: number }`, the level in dB. Spec example: values near -39.9 in quiet parts. |
| Same as text | `GET /library/streams/{streamId}/loudness` (`libraryGetStreamsStreamLoudness`). Optional `subsample`. | One number per line, one per 100 ms. |
| Stream id | `Media[0].Part[0].Stream[]` where `streamType === 2` (audio); use `id`. | Schema `stream`: `id`, `streamType`, `canNormalizeLoudness`, `samplingRate`, `bitDepth`. |
| Errors | `403` media not accessible. `404` "The stream doesn't exist, or the loudness feature is not available on this PMS". | |
| Make the data | `PUT /library/metadata/{ids}/analyzeLoudness` (admin token). | Not needed for the client. |
| Server flag | `GET /` field `ownerFeatures` lists `loudness`; `project/music/artist-metadata.md` read that list on the user's server and found `loudness` in it [13] verified from the repo note. | Whether `levels` answers 200 for this server's tracks is not verified. |

Facts about the data: one scalar per 100 ms is 10 Hz and has no frequency split. It can drive bar height, a pulse, a glow or a waveform seek bar. For a 5-minute track the answer holds about 3,000 values. Interpolate between values on each frame and index by `av.getCurrentTime()`. Plexamp uses the same data for its waveform seek bar and its Soundprint visualiser (`project/music/ux-research.md`, from Plex pages).

### 1.5 Fallback: fake visualiser

No source needed. Drive bars from a noise function of the clock, seeded by `ratingKey`, with the amplitude scaled by play state (still when paused). It costs nothing in network or memory. It does not follow the music. Say so in the product (for example, call it "Ambient"), or users will see mismatch on loud or quiet passages.

## 2. Draw cost

### 2.1 WebGL on the 2018 TV

| Fact | Source | Status |
|---|---|---|
| Samsung's web engine table: "WebGL API (Canvas 3D)" Yes for Tizen 4.0 (and every version listed, 2.3 to 10.0). Canvas API Yes. | [2] | verified (cell read after expanding `rowspan`) |
| The table has no WebGL 2 row, and the page text has no "WebGL 2". | [2] | verified |
| Tizen 4.0 (2018) uses Chromium M56. | [2] | verified |
| Chrome 56 "brings support for WebGL 2.0", "currently available ... on Windows, macOS, and Linux, and is coming soon to Android" (blog, 2017-03-16). | [5] | verified |
| WebGL 2 needs OpenGL ES 3.0-class hardware. The TV GPU is not documented. | none | not verified |
| The app already asks for `getContext('webgl')` for its 2x2 background, with a 2D fallback. No record says which branch the NU7090 takes. | `app/js/ui/backdrop.js` | verified (code); TV result not verified |
| Samsung memory guide: a canvas back buffer is width x height x 4 bytes (8.3 MB at 1920x1080); WebGL textures, buffers and programs are not freed by garbage collection; free them with `deleteTexture` etc. and `WEBGL_lose_context`. | [11] | verified |
| Same guide: each full-screen compositing layer is about 8 MB GPU memory at FHD; do not promote every element with `translateZ(0)`. | [11] | verified |
| Samsung gives no GPU model, fill-rate or WebGL limit for 2018 TVs. | [2][11] | verified by absence |

### 2.2 Butterchurn (read from the npm packages and GitHub)

| Item | Finding | Status |
|---|---|---|
| Versions | npm `latest` is `2.6.7`. GitHub `master` is `3.0.0-beta.5` (npm tag `beta`). | verified [6] |
| WebGL version, `2.6.7` | `canvas.getContext('webgl2', ...)`, 30 shaders with `#version 300 es`, `texImage3D`. No WebGL 1 path. Its `isSupported` returns false without `webgl2` or `AudioContext`. | verified [6] |
| WebGL version, `3.0.0-beta.5` | README: "requires the browser support WebGL 2". `isSupported.js` tests `getContext("webgl2")`. | verified [6] |
| Extensions | Only `EXT_texture_filter_anisotropic` (and its prefixed names), optional. No float-texture or draw-buffers extension in `2.6.7`. | verified [6] |
| WebAssembly | `3.0.0-beta.5` depends on `eel-wasm` and `@assemblyscript/loader`. `2.6.7` has no `WebAssembly` string in its bundle. | verified [6] |
| Size, `2.6.7` | `lib/butterchurn.min.js` 192,520 bytes (40,583 gzipped). Presets: `butterchurnPresetsMinimal.min.js` 191 KB; `butterchurnPresets.min.js` 654 KB; `butterchurnPresetsExtra.min.js` 845 KB. | verified [6] (measured on the downloaded tarballs) |
| JS features | The `2.6.7` bundle is Babel ES5 output (`_classCallCheck`). It has one arrow function and some `const`. A fixed-string search found none of `**`, `??`, `async`, `await`, `Promise`, `padStart`, `Object.entries`, `Object.values`, `.flat(`, `.finally(`. (`?.` matched three decimals such as `?.2:.5`.) It uses `Object.assign`, `Array.from` and typed arrays. The presets run through `new Function(...)` for their equations. | verified by search; not parsed with esbuild |
| Audio input | The visualiser takes an `AudioContext` and calls `createAnalyser()` for L and R; it reads `getByteTimeDomainData` into 1,024-byte arrays (`numSamps` 512) and runs its own FFT. | verified [6] |
| Audio without an AnalyserNode | `render({ audioLevels: { timeByteArray, timeByteArrayL, timeByteArrayR } })` replaces the analyser. You can pass 1,024-byte arrays made from any source, such as a fake signal or levels data. `createVisualizer` still needs an `AudioContext` object. | verified [6] |
| Preset output cost | Unknown on the TV. Presets are MilkDrop shaders with a per-frame warp mesh and several full-size textures. | not verified |
| Known TV or old-Chromium reports | None in the README or package. A GitHub issue search on `jberg/butterchurn` for `webgl1`, `tizen`, `smart tv`, `webgl2` returned one unrelated issue (#50, "Sketch out AssemblyScript loader"). | verified [6] |

Consequence: on a TV with no WebGL 2, Butterchurn does not run, and a WebGL 1 port would be a rewrite of its 30 shaders. On a TV with WebGL 2 it runs from synthetic or levels-driven arrays and does not need `<audio>`.

### 2.3 Canvas 2D, WebGL and CSS on this TV

| Measurement | Value | Status |
|---|---|---|
| Full-screen CSS `radial-gradient`: 11 fps, worst frame 1,928 ms | Q60B, Tizen 6.5 | verified [7] |
| 2x2 2D canvas stretched by CSS: 20 fps, worst frame 207 ms | Q60B | verified [7] |
| 2x2 WebGL canvas stretched: 49 to 50 fps, p50 17 ms, worst 80 ms | Q60B | verified [7] |
| Code comment: a software canvas stretched to full screen costs about 100 ms per change | `backdrop.js` | verified (comment) |
| Now-playing screen today: 59 to 61 fps, p50 17 ms, p95 17 to 19 ms, max 21 to 54 ms | NU7090, 2026-11-30 | verified [7] |
| Home: 24 to 28 fps, p95 82 to 102 ms | NU7090 | verified [7] |
| Per-tile compositor layers made no measurable difference | Q60B | verified [7] |
| Any visualiser draw cost | none | not measured |

Reading of these numbers (inference, not a measurement): a 2D canvas on the Q60B is slow even at 2x2, so a 1920x1080 2D canvas redrawn every frame is a risk on the older NU7090. A canvas redraw invalidates only the canvas layer, not the page; whether a smaller canvas scaled by `transform` is cheaper is what step 2 measures.

Options in order of cost (proposals):

| Option | Needs | Draw cost basis |
|---|---|---|
| A. 32 DOM bars, each `transform: scaleY()` | clock, levels or bands | Only `transform`: fits the project rule. Measured by step 2 (`dom`). |
| B. Small 2D canvas (480x270) scaled to 1920x1080 by `transform: scale(4)` | clock, levels or bands | 0.5 MB back buffer. Not measured. |
| C. WebGL 1 canvas at 960x540 with one custom fragment shader | clock, levels or bands | GPU only. Not measured. |
| D. Butterchurn at 640x360 or 960x540 | WebGL 2, 1,024-byte arrays | Heaviest. Gate: step 1 `webgl2: true`, then step 2 `glheavy` passes. |

## 3. Now-playing screen

### 3.1 Spotify TV now-playing (Spotify and Apple App Store pages)

From the Spotify screenshot in `project/music/img/spotify-now-playing.jpg` (source [15], Spotify's own set on its Apple TV App Store page; the image was viewed) and the Spotify newsroom [16]:

- The art or video fills the whole screen behind everything. [15] verified
- Top: a chip at top left (here, the playlist "Discover Weekly" with its cover); Home, Search, Your Library in the centre; the profile picture at top right. [15] verified
- Bottom left: a square cover (about 176 px on a 1920x1080 frame), the title large, the artist below. [15] verified
- Under that: one thin progress bar across the screen; elapsed time at the left and total at the right. A round pause button sits at the far left of the bar with a white focus ring: initial focus is on Play/Pause. [15] verified
- Row of four round buttons: Previous, Next, Shuffle, Repeat. At the right of that row, three pill buttons: Lyrics, Queue & Jam, Dark mode. A "Save" pill sits above the bar at the right. [15] verified
- A shelf "About the artist" starts below the buttons, and runs off the bottom edge. [15] verified
- Dark mode: "simply turn on Dark mode through Now Playing view ... dim the screen and tune down the visuals" [16] verified. The newsroom post is dated 2023-11-09 [16] verified.
- No visualiser text exists on the pages read. Spotify's TV "visuals" are the art or video background. [15][16] verified by absence
- Remote key behaviour on this screen is not documented by Spotify [15][16] (not verified). `project/music/ux-research.md` found only that Back dismisses the Jam QR notice.

### 3.2 Contrast with `samsung-tv-design-rules.md` and the current screen

| Topic | Samsung rule in the repo | Spotify screen | SamSUCKS now-playing (`app/js/screens/nowplaying.js`) |
|---|---|---|---|
| Controls | Hide 5 s after the last input; Left or Right with controls hidden seeks 10 s and shows controls; Select, Up or Down show controls with Play/Pause focused (a video pattern; Samsung gives none for music) | Always visible. Initial focus: Play/Pause. | Always visible. Zones `buttons` and `list`; Left/Right move across 6 buttons; Down enters the Up next list. No hide timer. |
| Background | none | Full-bleed art or video | `useAmbience(UltraBlur colours)` (2x2 WebGL) plus a 600 px cover |
| Queue | not documented | Behind a "Queue & Jam" button | Always shown as the Up next list (5 rows) |
| Lyrics, dark mode | not documented | Pill buttons at right | Not built |
| Progress | Time shown as current, remaining and total (video cases) | Thin bar, elapsed left, total right | Bar with elapsed and total |
| Animation | `transform` and `opacity` only (project rule) | not applicable | Rows move by `translateY`; bar fill by `transform` |

Design consequences (proposals):

- A full-bleed visual layer under the existing controls matches Spotify. It sits on the same z-level as `ambience`. A visualiser in that layer must cost under the Now-playing baseline listed in 2.3 (about 60 fps today), or the Back and arrow keys feel slow.
- Keep the key rules from `samsung-tv-design-rules.md`: no extra keys; the 5 s hide timer is a SamSUCKS choice, not a Samsung one. If controls hide to show the visualiser, Select, Up or Down must bring them back.
- Add a "dim" state like Spotify's Dark mode: fewer visuals, low motion. It also helps screen burn-in; Samsung rules on the screensaver for audio are in `project/music/research.md`.

## 4. Spike steps on the NU7090

Run all steps on a dev build (`./scripts/deploy.sh --dev`) with `docker compose up -d devserver`. Steps 4, 5 and 7 need a track that plays now: start any album from the UI first. They stop the app's own AVPlay session, so restart the app after step 5. Each `tveval.sh` call prints one `eval →` line from `build/tv.log`. The snippets below were syntax-checked in Node and the draw helper was run against a fake canvas; none ran on a TV.

Helpers that exist in the repo: `tools/tveval.sh`, `window.__bench(keys, gapMs)`, `window.__css(text)` (`app/js/dev/remote.js`), and `window.__ss = { router, session, nav, music }` in dev builds (`app/js/app.js`). `__vz` is defined by step 2 and is not in the repo.

Thresholds are chosen here from the measured baselines (Now-playing 59 to 61 fps; Home 24 to 28 fps ships today). They are proposals.

### Step 0. On the host: CORS and levels (no TV)

```text
curl -sI -H 'Origin: http://example.invalid' "$PLEX_SERVER_URL<PART_KEY>?X-Plex-Token=$PLEX_TOKEN" | grep -i '^access-control'
node .claude/skills/plex-api/scripts/call.mjs /library/streams/<AUDIO_STREAM_ID>/levels subsample=50
```

`<PART_KEY>` is `Media[0].Part[0].key` of a track; `<AUDIO_STREAM_ID>` is the `id` of the stream with `streamType` 2. Pass for CORS: an `access-control-allow-origin` header (`*` or the origin). Fail: no header; step 5 with `crossOrigin` then fails to load. Pass for levels: HTTP 200 and a `Level` array. Fail: 404 (data not made) or 403.

### Step 1. WebGL 1, WebGL 2 and AudioContext

```text
tools/tveval.sh '(function(){var r={};["webgl","experimental-webgl","webgl2"].forEach(function(n){try{r[n]=!!document.createElement("canvas").getContext(n)}catch(e){r[n]="err"}});var g=document.createElement("canvas").getContext("webgl");if(g){var d=g.getExtension("WEBGL_debug_renderer_info");r.renderer=d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER);r.maxTex=g.getParameter(g.MAX_TEXTURE_SIZE);r.ext=g.getSupportedExtensions().length}r.audioCtx=!!(window.AudioContext||window.webkitAudioContext);r.ua=navigator.userAgent;return JSON.stringify(r)})()'
```

Pass: `"webgl":true` (needed for options C; the 2x2 background may already use it). `"webgl2":true` opens option D. `"webgl2":false` removes Butterchurn. Record `renderer` and `maxTex`. Fail: `"webgl":false` means options B and A only. Stop here for Butterchurn if `webgl2` is false.

### Step 2. Draw cost, no music needed

Define the helper once, then run the matrix. Open the Now-playing screen first so the numbers include the real screen. Each run is 8 s.

```text
tools/tveval.sh 'window.__vz=function(kind,w,h,sec){var c,g,x,bars,d=[],t0,last,loop,ut,i;if(kind==="dom"){c=document.createElement("div");c.style.cssText="position:fixed;left:0;top:0;width:1920px;height:1080px;z-index:99999";bars=[];for(i=0;i<32;i++){var b=document.createElement("div");b.style.cssText="position:absolute;bottom:0;left:"+(i*58+30)+"px;width:44px;height:900px;background:#4cf;transform-origin:50% 100%";c.appendChild(b);bars.push(b)}}else{c=document.createElement("canvas");c.width=w;c.height=h;c.style.cssText="position:fixed;left:0;top:0;z-index:99999;transform-origin:0 0;transform:scale("+1920/w+")";if(kind==="2d"){x=c.getContext("2d")}else{g=c.getContext("webgl");var sh=function(t,s){var o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);return o},p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,"attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"));g.attachShader(p,sh(g.FRAGMENT_SHADER,"precision mediump float;uniform float t;uniform vec2 r;void main(){vec2 q=gl_FragCoord.xy/r;float a=0.;for(int i=0;i<"+(kind==="glheavy"?24:1)+";i++){q+=0.02*vec2(sin(q.y*9.+t+float(i)),cos(q.x*9.-t));a+=q.x*q.y;}gl_FragColor=vec4(fract(a),q,1.);}"));g.bindAttribLocation(p,0,"p");g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))return "link failed "+g.getProgramInfoLog(p);g.useProgram(p);var bf=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,bf);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);g.uniform2f(g.getUniformLocation(p,"r"),w,h);ut=g.getUniformLocation(p,"t")}}document.body.appendChild(c);return new Promise(function(ok){loop=function(now){if(!t0)t0=last=now;else d.push(now-last);last=now;if(bars){for(i=0;i<32;i++)bars[i].style.transform="scaleY("+(0.2+0.6*Math.abs(Math.sin(now/300+i/5)))+")"}else if(x){x.clearRect(0,0,w,h);for(i=0;i<64;i++){x.fillStyle="hsl("+i*5+",80%,50%)";var bh=h*(0.2+0.6*Math.abs(Math.sin(now/300+i/5)));x.fillRect(i*w/64+2,h-bh,w/64-4,bh)}}else{g.uniform1f(ut,now/1000);g.drawArrays(g.TRIANGLE_STRIP,0,4)}if(now-t0<sec*1000)requestAnimationFrame(loop);else{document.body.removeChild(c);var s=d.reduce(function(a,b){return a+b},0);d.sort(function(a,b){return a-b});ok("fps="+Math.round(d.length*1000/s)+" p50="+d[d.length>>1].toFixed(0)+" p95="+d[Math.floor(d.length*0.95)].toFixed(0)+" max="+d[d.length-1].toFixed(0))}};requestAnimationFrame(loop)})};"vz ready"'
tools/tveval.sh '__vz("2d",1920,1080,8)' 20
tools/tveval.sh '__vz("2d",480,270,8)' 20
tools/tveval.sh '__vz("dom",0,0,8)' 20
tools/tveval.sh '__vz("gl1",1920,1080,8)' 20
tools/tveval.sh '__vz("gl1",960,540,8)' 20
tools/tveval.sh '__vz("glheavy",960,540,8)' 20
tools/tveval.sh '__vz("glheavy",1920,1080,8)' 20
```

`2d` draws 64 bars each frame. `gl1` is a one-pass shader; `glheavy` runs a 24-iteration loop per pixel in one pass, to load the GPU as a warp shader does. `dom` is option A: 32 bars moved with `transform: scaleY()` (the size arguments are ignored). The helper returns `link failed ...` when the TV rejects the shader; a run that prints fps without that text drew with a linked program. Canvas size is the first number pair; CSS `transform: scale()` stretches it to 1920x1080. Output is `fps p50 p95 max` in ms, the same format as `__bench`.

Pass: `fps >= 30` and `p95 <= 50`. Better: `fps >= 50`. Fail: `fps < 30` or `p95 > 50`. The first passing row sets the largest canvas to use. If `dom` passes and the canvas rows fail, use option A. If `gl1` passes, option C is open.

### Step 3. Keys still feel fast with a visualiser running

Run on the Now-playing screen with music playing. The visualiser and the key bench run together.

```text
tools/tveval.sh 'Promise.all([__vz("gl1",960,540,6),__bench(["right","left","right","left"],400)]).then(function(r){return r.join(" | ")})' 20
```

Use the canvas kind and size that passed step 2. Pass: the second result has `p95 <= 50` and `max <= 150`. Baseline without a visualiser: p95 17 to 19, max 21 to 54 (README). Fail: p95 above 50.

### Step 4. AVPlay spectrum bands

```text
tools/tveval.sh '(function(){var av=webapis.avplay,url=__ss.session.server.url(__ss.music.current().Media[0].Part[0].key),n=0,first=null,mx=0,f=function(b){n++;if(!first)first=Array.prototype.slice.call(b);for(var i=0;i<b.length;i++)mx=Math.max(mx,Math.abs(b[i]))};try{av.stop();av.close()}catch(e){}av.open(url);try{av.setSoundAnalysisListener(window.OBJ?{ongetbandsarray:f,ongetexception:function(e){first="get "+e.name},onsetexception:function(e){first="set "+e.name}}:f)}catch(e){return "set failed "+e.name}return new Promise(function(ok){av.prepareAsync(function(){av.play();setTimeout(function(){var r=JSON.stringify({calls:n,len:first&&first.length,first:first,max:mx});try{av.unsetSoundAnalysisListener()}catch(e){}av.stop();av.close();ok(r)},5000)},function(e){ok("prepare failed "+e)})})})()' 30
```

Pass: `calls` is at least 100 in 5 s (the page says every 30 ms, so about 160), `len` is 31 or 32, and `max` is above 0. Compare `first` with a second run: the values must change. Fail: `set failed NotSupportedError`, `calls: 0`, or all values 0. `set failed TypeMismatchError` means the argument shape is wrong, not that the TV lacks the call: run `tools/tveval.sh 'window.OBJ=1'` and repeat the step; that sends the object form `{ongetbandsarray, ongetexception, onsetexception}`, and any `get` or `set` error text appears in `first`. Pass makes the 31-band bar visualiser (options A to C) the main path.

### Step 5. `<audio>` and `AnalyserNode`

```text
tools/tveval.sh '(function(cors){var a=document.createElement("audio");if(cors)a.crossOrigin="anonymous";a.src=__ss.session.server.url(__ss.music.current().Media[0].Part[0].key);var C=window.AudioContext||window.webkitAudioContext,x=new C(),an=x.createAnalyser(),b=new Uint8Array(512),s=[],i;an.fftSize=1024;x.createMediaElementSource(a).connect(an);an.connect(x.destination);__ss.music.pause();return new Promise(function(ok){a.onerror=function(){ok("audio error "+(a.error&&a.error.code))};a.play().then(function(){var k=0,h=setInterval(function(){an.getByteFrequencyData(b);var m=0;for(i=0;i<512;i++)m=Math.max(m,b[i]);s.push(m);if(++k===20){clearInterval(h);a.pause();ok(JSON.stringify({ctx:x.state,t:a.currentTime,max:s}))}},250)},function(e){ok("play failed "+e.name)})})})(true)' 30
```

The snippet pauses the app's own music first, so any sound you hear comes from the `<audio>` element. Listen while it runs. Pass: the music is audible, `ctx` is `running`, and the `max` list holds values above 0 that change. Fail: an `audio error` line (the server has no CORS header), a `max` list of only zeros, or no sound. For a silent-by-CORS check, edit the last `(true)` to `(false)` and run it again: with `false` and a cross-origin URL, the spec says zeros and silence. Restart the app afterwards.

### Step 6. Server levels in the app

Needs step 0 to pass. In the app, read the levels once and sync them to the player clock.

```text
tools/tveval.sh 'fetch(__ss.session.server.url("/library/streams/"+__ss.music.current().Media[0].Part[0].Stream.filter(function(s){return s.streamType===2})[0].id+"/levels",{subsample:300}),{headers:{Accept:"application/json"}}).then(function(r){return r.status+" "+r.headers.get("content-type")})'
```

Pass: `200 application/json`. Fail: `404` or `403`. (`Server.url` adds the token and takes extra params as its second argument. If the queue item has no `Stream` list, read `/library/metadata/<ratingKey>` first.)

### Step 7. Decode cost, only if steps 4 and 5 fail

Use a FLAC track of 4 minutes or more.

```text
tools/tveval.sh '(function(){var t=performance.now(),x=new (window.AudioContext||window.webkitAudioContext)();return fetch(__ss.session.server.url(__ss.music.current().Media[0].Part[0].key)).then(function(r){return r.arrayBuffer()}).then(function(b){var t1=performance.now();return new Promise(function(ok,no){x.decodeAudioData(b,function(a){ok(JSON.stringify({fetchMs:Math.round(t1-t),decodeMs:Math.round(performance.now()-t1),bytes:b.byteLength,sec:Math.round(a.duration),rate:a.sampleRate,ch:a.numberOfChannels,floatMB:Math.round(a.length*a.numberOfChannels*4/1048576)}))},no)})})})()' 120
```

Pass: `decodeMs <= 30000` and the app stays up (`grep -c boot build/tv.log` is the same before and after). Fail: a longer decode, or a reload. `floatMB` follows the context rate (`rate`), so a 5-minute stereo track gives about 106 (44.1 kHz) or 115 (48 kHz); record it for the memory budget.

### Decision table

| Result | Visualiser path |
|---|---|
| Step 4 passes | Bars from AVPlay bands. Options A, B or C by step 2. |
| Step 4 fails, step 6 passes | Bars from levels (10 Hz) plus interpolation. |
| Both fail | Fake visualiser. |
| Step 5 passes and step 4 fails | `<audio>` path is possible; costs a codec and gap re-test. Prefer levels over this. |
| Step 1 `webgl2: true` and step 2 `glheavy` passes | Add Butterchurn with 1,024-byte arrays from bands, levels or fake data. |

## Not verified

- That `setSoundAnalysisListener` sends data on a Tizen 4.0 TV (step 4). The page lists it as deprecated since 2.4 and does not give a `since` or an "until".
- The band count and value range: the page says 31 bands and `Array[32]`.
- `MediaElementAudioSourceNode` on Tizen 4.0, and whether the TV routes `<audio>` so that the analyser gets data (step 5).
- PMS CORS headers on part URLs (step 0); whether `<access origin="*">` affects Web Audio CORS.
- Whether `/library/streams/{id}/levels` answers 200 on the user's server (steps 0 and 6).
- That the NU7090 returns a `webgl` context, and whether it returns `webgl2` (step 1). The GPU model.
- Any visualiser frame cost on the NU7090 (steps 2 and 3).
- That Chromium 56 has no WebAssembly. No primary source was read; the Chromium 57 release notes are the place to check. If the Tizen 4.0 build has it, Butterchurn 3 beta still needs WebGL 2.
- Whether the Tizen 4.0 Chromium build exposes WebGL 2: the Chromium blog [5] covers desktop and says Android was "coming soon".
- `decodeAudioData` time and memory on the NU7090 (step 7); the 25 s report on Tizen 5.5 [12] is from a search snippet. Whether Chromium 56 resamples decode output to the context rate as the current spec says.
- `<audio>` codec support, gap and seek behaviour on the TV.
- Spotify's remote-key behaviour on the now-playing screen.
- Butterchurn per-frame cost on any TV; any TV or Chromium 56 report for it.
- That esbuild `--target=chrome56` leaves Butterchurn `2.6.7` unchanged (it is a pre-built bundle; `check.sh` was not run).
- The Samsung Web Audio guide on docs.tizen.org: the sandbox blocked the host.
- Whether the AVPlay and `<audio>` paths treat a screen saver or auto power-off differently for a visualiser screen (`research.md` already lists the screen saver as not verified).

## Sources

| # | URL | What was read |
|---|---|---|
| 1 | https://developer.samsung.com/smarttv/develop/api-references/samsung-product-api-references/avplay-api.html | AVPlay API: methods, `setSoundAnalysisListener`, `AVPlaySoundAnalysisCallback`, `enableAudioStream` (whole page saved and searched) |
| 2 | https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html | Chromium version per Tizen; Graphics and Media tables (WebGL API, Canvas API, Web Audio API) |
| 3 | https://www.w3.org/TR/webaudio/ | Web Audio spec: section "Security with MediaElementAudioSourceNode and Cross-Origin Resources", `AnalyserNode` |
| 4 | `.claude/skills/plex-api/spec/openapi.json` (Plex PMS OpenAPI 1.2.3, from https://developer.plex.tv/pms) | `libraryGetStreamsStreamLevels`, `libraryGetStreamsStreamLoudness`, `libraryMetadataPutAnalyzeLoudness`, `transcodeStart`, schema `stream` |
| 5 | https://blog.chromium.org/2017/03/faster-3d-rendering-with-webgl-20.html | WebGL 2 in Chrome 56 |
| 6 | https://github.com/jberg/butterchurn (`README.md`, `package.json`, `src/isSupported.js`, `rollup.config.js`) and npm tarballs https://registry.npmjs.org/butterchurn/-/butterchurn-2.6.7.tgz and https://registry.npmjs.org/butterchurn-presets/-/butterchurn-presets-2.4.7.tgz | WebGL 2 use, extensions, sizes, audio input, `render({audioLevels})` |
| 7 | `README.md` "Performance notes" in this repo | Q60B background renderer table; NU7090 music screens table |
| 8 | `project/music/tv-spike.md` in this repo | NU7090 AVPlay results; `<video>` pauses AVPlay |
| 10 | `app/config.xml` in this repo | `<access origin="*">`, privileges |
| 11 | https://developer.samsung.com/smarttv/develop/guides/web-app-memory-optimization-guide.html | Canvas, WebGL and Web Audio memory notes (sections 2.2, 9.1 to 9.3, layers) |
| 12 | https://forum.developer.samsung.com/t/webaudio-on-tizentv/25669 | Report of slow `decodeAudioData`; search snippet only |
| 13 | `project/music/artist-metadata.md` in this repo | `ownerFeatures` on the user's server |
| 15 | https://apps.apple.com/us/app/spotify-music-and-podcasts/id324684580?platform=tv | Spotify TV screenshots; local copy `project/music/img/spotify-now-playing.jpg` |
| 16 | https://newsroom.spotify.com/2023-11-09/find-your-favorite-audio-more-easily-with-the-redesigned-spotify-on-tv-experience/ | Now Playing view and Dark mode text |
| 17 | https://developer.samsung.com/SmartTV/develop/guides/multimedia/media-playback/using-audio-elements.html | `<audio>` is a supported way to play audio on Samsung TV; no analyser notes |
| 18 | https://developer.samsung.com/smarttv/develop/api-references/tizen-web-device-api-references/tvaudiocontrol-api.html | `tizen.tvaudiocontrol` methods |
| 19 | https://developer.samsung.com/smarttv/develop/api-references/samsung-product-api-references.html | Samsung product API index |
| 20 | `project/music/prototype-verdict.md` in this repo | Prototype ran in a desktop browser against the user's server |
