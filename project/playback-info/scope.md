# Playback info panel: scope

Status: needs-triage
Size: M
Depends on: nothing
Source: `project/roadmap/issues/03-playback-info-panel-scope.md`

## Scope

- The `info` key toggles a read-only info panel in `app/js/screens/player.js`. `info` or Back closes it. Down keeps the audio and subtitle panel.
- Release panel: "Direct play" or "Transcoding", container, video codec and resolution, audio codec and channels, bitrate. A transcode adds one plain reason. `decideMode` in `app/js/playback/policy.js` returns the reason. Values are read once when the panel opens.
- Dev builds only (behind `__DEV__`): dropped frames, buffer level, AVPlay or `<video>`, 4K mode, HLS session id and URL, time to first frame. These refresh each second while the panel is open.
- Dev builds only: Plex transcode speed and throttled state from `/transcode/sessions`, asked every 5 s while the panel is open.
- Dev builds only: the `red` key writes all panel values to the devserver log (`build/tv.log`) and shows "Sent to log".

## Out of scope

- A Settings toggle or a saved choice.
- Audio and subtitle track details.

## Checks

- Release bundle holds none of the dev code (`check.sh` already tests this for `startDevRemote`; extend it to the panel's dev module).
- The `/transcode/sessions` response shape is not recorded yet. Record it in the first ticket.
