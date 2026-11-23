# Playback info panel: scope

Type: grilling
Status: resolved
Blocked by: none

## Question

What does the user-facing playback panel show in release builds (for example codec, bitrate, direct play or transcode)? What extra detail goes in dev builds only? What is its size (S/M/L)?

## Answer

Size M.

- The `info` key toggles a new read-only info panel. `info` or Back closes it. Down keeps the audio and subtitle panel.
- Release panel: "Direct play" or "Transcoding", container, video codec and resolution, audio codec and channels, bitrate. A transcode adds one plain reason. `decideMode` in `app/js/playback/policy.js` returns the reason.
- Release values are read once when the panel opens.
- Dev builds only (behind `__DEV__`): dropped frames, buffer level, AVPlay or `<video>`, 4K mode, HLS session id and URL, time to first frame. These refresh each second while the panel is open.
- Dev builds only: Plex transcode speed and throttled state from `/transcode/sessions`, asked every 5 s while the panel is open.
- Dev builds only: the `red` key writes all panel values to the devserver log (`build/tv.log`) and shows "Sent to log".
- Out of scope: a Settings toggle or saved choice; audio and subtitle track details.
