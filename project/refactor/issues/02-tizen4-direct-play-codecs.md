# Tizen 4 direct-play codec support

Type: research
Status: resolved
Blocked by: none

## Question

Which video, audio and container formats can a 2018 Samsung TV (Tizen 4.0, Chromium 56, the dev TV is an NU7090) play through AVPlay? `screens/player.js` `DIRECT` describes a 2022 Tizen 6.5 TV. The playback-session design needs a capabilities table per model year. Use Samsung docs first. Mark every claim not checked on a TV. Include audio-only formats (MP3, AAC, FLAC, ALAC) because music reuses the table.

## Answer

Findings: branch `research/tizen4-codecs`, file `research/tizen4-codecs.md` (local, not pushed). Nothing ran on a TV. Each claim in the file is tagged docs, forum or unverified on TV.

- Platform by year: 2018 Tizen 4.0 (Chromium 56), 2019 Tizen 5.0 (63), 2020 Tizen 5.5 (69), 2021 Tizen 6.0 (76), 2022 Tizen 6.5 (85).
- Video: H.264 on every year (FHD level 4.1 on 2018 and 2019, 4.2 from 2020). HEVC on every year, only in MKV, MP4 and TS. VP9 is UHD-only on 2018 and 2019. AV1 is not listed before 2020, so `DIRECT.video.av1` in `screens/player.js` is wrong for 2018 and 2019.
- Audio in video: AC3, E-AC3, AAC, MP3, Opus and Vorbis on every year. DTS on none. FLAC in video: reports are mixed.
- Audio-only: Samsung lists MP3, AAC, FLAC, ALAC, OGG, WAV, WMA, AIFF and APE with no year split. Per-year support is unverified.
- `<video>` and `<audio>`: Samsung publishes no codec list. 4K and adaptive streams need AVPlay.
- Runtime detection: no API returns the model year. Use `tizen.systeminfo.getCapability("http://tizen.org/feature/platform.version")`. Key the capabilities table by Tizen version, with hardware flags for AV1 and HEVC level, because TVs from 2023 upgrade their OS.

Open (for ticket 08 or a TV test):
- The NU7090 tier (2018 UHD tiers differ in H.264 fps and bitrate).
- Which of MKV, TS, FLAC and Opus `<video>` plays on Chromium 56 (`canPlayType`).
- Standalone FLAC, OGG, WAV and ALAC, and FLAC in MKV, on AVPlay.
- Plex HLS with copied HEVC video on a 2018 set (one vendor source says no).
- What `getCapability(platform.version)` and `getModel()` return on the NU7090.
- Whether `app/config.xml` declares the productinfo privilege.
- The Samsung year pages lost their table layout when fetched; re-read the H.264 cells in a browser.
