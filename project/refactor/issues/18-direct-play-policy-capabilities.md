# 18: Direct-play policy and capabilities table

Status: ready-for-agent
Blocked by: 12
Parent: `project/refactor/spec.md` (slice 7, first half)
Design: `project/refactor/issues/08-playback-session-interface.md`, `project/refactor/issues/02-tizen4-direct-play-codecs.md`

## What to build

The choice between direct play and HLS comes from a pure policy and a table keyed by Tizen version. Today's `DIRECT` table wrongly allows AV1 on 2018 and 2019 TVs. After this ticket those TVs play AV1 through HLS, and DTS goes to HLS on every year.

This ticket is the first half of spec slice 7. The spec keeps slice 7 as one L; the user split it. Ticket 19 extracts the playback session and uses this policy. Here, today's `screens/player.js` calls the new functions in place of `DIRECT` and its own `decideMode`; nothing else in the player changes. Today's HLS fallback on a direct-play failure catches a wrong table entry.

Read spec section 7 for `decideMode`, `capabilitiesFor`, `deviceCapabilities` and the capabilities rules (rows 4.0, 5.0, 5.5, 6.0, 6.5; AV1 from 5.5 only; VP9 for 4K only on 4.0 and 5.0; DTS on none; H.264 on all; HEVC in MKV, MP4, TS on all; an audio-only list for music).

## Acceptance criteria

- [ ] First, write `test/policy.test.mjs`. Watch it fail. Cases:
  - [ ] 2018 AV1 gives `hls`.
  - [ ] DTS gives `hls`.
  - [ ] HEVC in MKV gives `direct` on every year.
  - [ ] VP9 1080p on 2018 gives `hls`; VP9 4K gives `direct`.
  - [ ] An image subtitle gives `hls`.
  - [ ] A sidecar or embedded text subtitle gives `direct`.
  - [ ] No audio stream gives `direct`.
  - [ ] `capabilitiesFor('4.0')`, `('6.5')`, `('7.0')` (gets the 6.5 row) and `(null)` (gets the 4.0 row).
- [ ] `playback/policy.js` exports a pure `decideMode({ media, audioStream, subStream, caps })`.
- [ ] `platform/capabilities.js` exports `capabilitiesFor(version)` and `deviceCapabilities()`; an unknown version or a browser gets the 4.0 row.
- [ ] `screens/player.js` no longer holds `DIRECT` or its own `decideMode`.
- [ ] TV check (NU7090): record the `getCapability(platform.version)` value, and confirm an AV1 file now plays through HLS. List any step not run.
- [ ] `tsc -p jsconfig.json` reports zero errors.
- [ ] `./scripts/dev.sh ./scripts/check.sh` passes.

## Comments

TV check not run. `sdb devices` lists the NU7090 (192.168.0.49:26101) and the devserver answers on port 8790, but this worktree has no TV settings file, so `./scripts/deploy.sh --dev` stops with "Run ./scripts/setup.sh first". Steps still to do on the TV:
- Deploy a dev build of this branch.
- Record `tools/tveval.sh "tizen.systeminfo.getCapability('http://tizen.org/feature/platform.version')"`. Expected a 4.0 value; not checked.
- Play an AV1 file and confirm the `playing after Nms` log shows HLS, not direct.
- Open items from ticket 02 stay open (NU7090 tier, HLS with copied HEVC on a 2018 set).
