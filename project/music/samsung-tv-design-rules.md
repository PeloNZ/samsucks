# Samsung TV design rules for the music tab

Checked on 2026-11-24. Goal: collect Samsung's own rules for remote keys, focus, layout, media UI and store approval. Feeds the TV music tab design (`project/music/ux-research.md` section "Samsung").

This file does not repeat screen saver or AVPlay facts. See `project/music/research.md` for those.

## How to read this file

- Every fact has a URL. All URLs are Samsung (developer.samsung.com or github.com/SamsungDForum). No blogs.
- Fetch method: WebFetch returns a model summary of the page, not raw HTML. Treat quoted words as the summary's quote of the page. Re-read the page before you cite a number in a ticket.
- Samsung's pages carry no date. Search metadata showed the Input Methods and Media Player design pages as years old, and Remote Control and Terminating Applications as about 1,500 to 1,700 days old (search tool output, not the page). Samsung gives no "valid since" for most rules.
- "Not documented" means the page was read and does not say it. It does not mean the TV does not do it.
- Page keys used below:

| Key | URL |
|---|---|
| RC | https://developer.samsung.com/smarttv/develop/guides/user-interaction/remote-control.html |
| TVID | https://developer.samsung.com/smarttv/develop/api-references/tizen-web-device-api-references/tvinputdevice-api.html |
| FAQ-UI | https://developer.samsung.com/smarttv/develop/faq/user-interaction.html |
| FAQ-OTH | https://developer.samsung.com/smarttv/develop/faq/other-features.html |
| TERM | https://developer.samsung.com/smarttv/develop/guides/fundamentals/terminating-applications.html |
| MT | https://developer.samsung.com/smarttv/develop/guides/fundamentals/multitasking.html |
| IME | https://developer.samsung.com/smarttv/develop/guides/user-interaction/keyboardime.html |
| CFG | https://developer.samsung.com/smarttv/develop/guides/fundamentals/configuring-tv-applications.html |
| RES | https://developer.samsung.com/smarttv/develop/guides/fundamentals/managing-screen-resolution.html |
| R219 | https://developer.samsung.com/smarttv/develop/guides/base_screen_resolution.html |
| TTS | https://developer.samsung.com/smarttv/develop/guides/fundamentals/text-to-speech.html |
| D-PRI | https://developer.samsung.com/smarttv/design/design-principles.html |
| D-IN | https://developer.samsung.com/smarttv/design/input-methods.html |
| D-APPS | https://developer.samsung.com/smarttv/design/apps-screen.html |
| D-MP | https://developer.samsung.com/smarttv/design/media-player.html |
| D-UXC | https://developer.samsung.com/smarttv/design/ux-checklist.html |
| D-TXT | https://developer.samsung.com/smarttv/design/text-input.html |
| D-QA | https://developer.samsung.com/smarttv/design/smart-tv-application-design-qa.html |
| CL | https://developer.samsung.com/smarttv/develop/development-checklist.html |
| CL-MAN | https://developer.samsung.com/smarttv/develop/development-checklist/mandatory-features.html |
| CL-COM | https://developer.samsung.com/smarttv/develop/development-checklist/common.html |
| CL-VID | https://developer.samsung.com/smarttv/develop/development-checklist/video.html |
| SO | https://developer.samsung.com/tv-seller-office/checklists-for-distribution/application-ui-description.html |
| SAMPLE | https://github.com/SamsungDForum/SampleWebApps-PlayerAvplay |

Pages that returned 404 (so do not cite): `/smarttv/design/index.html`, `/smarttv/develop/guides/fundamentals/web-app-design-guide.html`, `/smarttv/develop/guides/user-interaction/spatial-navigation.html`. Samsung has no spatial navigation guide page that I could find.

---

## 1. Remote keys

### 1.1 Remote types

| Topic | What Samsung states | Source |
|---|---|---|
| Basic remote | Number keys, colour keys, playback keys. | RC |
| Smart Remote | "Only supported on Samsung UHD TVs." Essential keys plus special keys. The "123" key opens an on-screen number pad. | RC, D-IN |
| Primary input | Smart Remote. "All applications must be designed so that using only the Smart Remote will give access to all of their features." Use only basic buttons so the app does not depend on locale or TV model. | D-IN |
| Other input | Some models support touch. External mouse or touchpad also works. | D-IN |
| Smart Remote buttons | Four direction keys, SELECT, RETURN, channel, volume, playback (only Play/Pause on Smart Remote, see 4), POWER, 123. | D-IN, D-MP |
| Click vs long press (basic remote) | Rewind click = `MediaRewind`; long press = `MediaTrackPrevious`. Fast Forward click = `MediaFastForward`; long press = `MediaTrackNext`. | RC |
| Click vs long press (Smart Remote) | Back click = `Back`; long press = `Exit`. | RC |
| Emulator | `MediaTrackPrevious` and `MediaTrackNext` are not supported on the emulator. | RC |
| Some keys support long press, some do not | "See the Remote Control guide." The guide gives only the pairs above. | FAQ-UI |

### 1.2 Key codes (RC, Table 3)

| Group | Key name = code |
|---|---|
| Navigation | ArrowLeft 37, ArrowUp 38, ArrowRight 39, ArrowDown 40, Enter 13, Back 10009 |
| Numbers | 0 to 9 = 48 to 57, Minus 189 |
| Volume | VolumeUp 447, VolumeDown 448, VolumeMute 449 |
| Channel | ChannelUp 427, ChannelDown 428, ChannelList 10073, PreviousChannel 10190 |
| Media | MediaPlayPause 10252, MediaPlay 415, MediaPause 19, MediaStop 413, MediaRecord 416, MediaRewind 412, MediaFastForward 417, MediaTrackPrevious 10232, MediaTrackNext 10233 |
| Colour | ColorF0Red 403, ColorF1Green 404, ColorF2Yellow 405, ColorF3Blue 406 |
| Other | Menu 18, Tools 10135, Info 457, Source 10072, Exit 10182, Guide 458, Search 10225, Caption 10221, E-Manual 10146, 3D 10199, Extra 10253, PictureSize 10140, Soccer 10228, Teletext 10200, MTS 10195 |

Source for the whole table: RC.

Caveats:
- Key codes "can vary by TV model and platform version, so use key names when possible" (FAQ-UI Q13).
- `getSupportedKeys()` returns the real list for the device. The TVID page says "the actual list of supported keys depends on the platform" and gives no code table itself (TVID).
- `MediaTrackPrevious` / `MediaTrackNext` have codes 10232 / 10233 in the table. The same page ties them to a long press on the Rewind / Fast Forward keys. It does not say whether a TV or remote has dedicated track keys. A Smart Remote has no rewind or fast forward key (D-MP lists only Play/Pause as a playback key), so no remote key sends these two there (inference from D-MP and RC).

### 1.3 Registration

| Topic | What Samsung states | Source |
|---|---|---|
| Privilege | `http://tizen.org/privilege/tv.inputdevice` in `config.xml`. | RC, TVID |
| No registration needed | ArrowLeft, ArrowUp, ArrowRight, ArrowDown, Enter, Back are "detected automatically". | RC |
| Cannot be registered | The same six keys are "mandatory". `getSupportedKeys()` does not list them. `registerKey()` throws `InvalidValuesError` for them. | TVID |
| All other keys | The RC page says keys in the table other than the six need `registerKey()` or `registerKeyBatch()`. It states this by implication, not as a rule (RC). Samsung's own sample registers each key it reads (SAMPLE `js/keyhandler.js`). | RC, SAMPLE |
| API versions | `getSupportedKeys`, `getKey`, `registerKey`, `unregisterKey`: since Tizen 2.3. `registerKeyBatch`, `unregisterKeyBatch`: since Tizen 2.4. RC says batch is available "since 2016 models" and "can improve launch time". | TVID, RC |
| Feature check | `tizen.systeminfo.getCapability("http://tizen.org/feature/tv.inputdevice")`. | TVID |
| Event result | A registered key fires DOM `keydown` and `keyup`. `name` follows DOM Level 3 key values when one exists. `code` is the `keyCode`. | TVID |
| Default behaviour once registered | "The registration blocks the key's default functionality." Registering a key and not handling it disables the key. "Do not register keys that are supposed to be handled by the platform." | FAQ-UI Q6, Q7 |
| Default behaviour unregistered | Not described as a list. The FAQ only says the platform keeps its own function (volume, Home, Power) if you do not register. | FAQ-UI Q7 |
| Reserved list | No list of reserved or forbidden keys exists on the pages read. | RC, TVID |
| Browser | Colour and playback keys "can't be made to work in the TV web browser." | FAQ-UI Q9 |
| Keyboard mapping | Esc = Return, arrows move focus, Windows key = Menu, F1 to F4 = colour keys A to D, F5 to F12 = Smart Hub, Source, Channel List, Volume, Channel. A USB keyboard cannot be disabled. | FAQ-UI Q2, Q3 |
| `preventDefault()` | Do not call it in `keydown` / `keypress` handlers: it breaks input elements and the IME. | FAQ-UI Q16, IME |

### 1.4 Back, Return and Exit

| Topic | What Samsung states | Source |
|---|---|---|
| Name | The RETURN key on the remote is the `Back` key (10009) in the API. | D-IN, RC |
| Home page | Return shows an exit confirmation popup. The app ends only on "Yes". Build the popup with an HTML element. Call `tizen.application.getCurrentApplication().exit()`. | TERM |
| Inner page | Return goes to the previous page. | TERM |
| Popup open | Return closes the popup. | CL-COM CO-US-05 |
| Long press | A long press of Return/Exit ends the app. "Do not register the Return/Exit key long-press." | TERM |
| Exit key | Leave `Exit` unregistered. It must close the app at once. A popup after Exit "causes your application to fail its certification". If a popup or the IME is open, Exit closes it. | FAQ-UI Q4, CL-COM CO-US-04 |
| After Return on the home page | Smart Hub or the TV channel screen, by model year ("2016+ models close to the TV channel screen" in the search summary of CL-COM). | CL-COM CO-US-05 |
| Return policy is mandatory | "The Return key policy must be followed." Listed for Signage (LFD only) in the mandatory table. | CL-MAN |
| `exit()` vs `hide()` | `exit()` closes the app. `hide()` keeps it in the background. | FAQ-UI Q15 |
| State on exit | JS pauses and state is not saved. | TERM |

### 1.5 Pointer and mouse

| Topic | What Samsung states | Source |
|---|---|---|
| Default | Mouse input is on by default. Disable with `<tizen:setting pointing-device-support="disable"/>` plus `<tizen:profile name="tv-samsung"/>`. | CFG, FAQ-UI Q1 |
| Smart Remote pointer | "Remote gestures move the cursor. Implement mouse support to enable this." The app gets mouse events. | FAQ-UI Q17 |
| Rules if pointer is used | Pointer must be large enough to see. Clickable areas must be large and clear. | D-PRI |
| Return and Exit by pointer | Touch and mouse users must be able to return or exit on every screen. Provide explicit on-screen Return and Exit buttons. | D-IN |
| Horizontal lists | When items are hidden, show an arrow button each side. A dimmed arrow means no more items. Arrows respond to mouse clicks only; one click scrolls one full set of visible items. Vertical lists use the mouse wheel. | D-IN |
| Outside click | A click outside a popup or context menu dismisses it. With a Cancel button, dismiss discards changes. Without one, changes save. | D-IN |
| Spatial navigation vs pointer switch | Not documented. Samsung does not say how the app learns the user switched between key and pointer mode. | none |

### 1.6 Voice

| Topic | What Samsung states | Source |
|---|---|---|
| Voice control inside apps | FAQ-OTH Q4: "Not supported inside apps. Voice works only for system functions, such as opening search or adjusting volume." | FAQ-OTH |
| Conflict | Samsung also publishes `tizen.voicecontrol` (since 4.0) and `webapis.voiceinteraction` (needs `required_version` 6.0 or higher, from the search summary) and a sample repo "SampleWebApps-VIF". Which is current is not stated. Not read in full. | https://developer.samsung.com/smarttv/develop/api-references/samsung-product-api-references/voiceinteraction-api.html, https://developer.samsung.com/smarttv/develop/api-references/tizen-web-device-api-references/voicecontrol-api.html, https://github.com/SamsungDForum/SampleWebApps-VIF |
| Voice guide (screen reader) | Reads HTML elements when the user turns it on. Set `autofocus` on one element at launch. Landmark ARIA roles are not supported. `aria-label` reads as expected on Tizen 4.0. `tabindex="-1"` makes an element focusable by script only. Composite widgets can trap arrow keys. Metadata `http://samsung.com/tv/metadata/use.voiceguide` (default true). | TTS, CFG |

---

## 2. Focus and navigation

| Topic | What Samsung states | Source |
|---|---|---|
| Only one focus | "Only one object can be focused on at a time." | D-UXC 4.2 |
| Visible focus | "The focused object must be clearly recognizable against the other objects." Focus must be "clear and highly visible". Same style within the app. Focused and selected items must look different. | D-UXC 4.3, 4.4, D-PRI |
| Focus ring size or colour | Not documented. No pixel size, colour, contrast ratio or scale factor. | D-PRI |
| Reach by arrows | "Users must be able to locate selectable objects using the four directional buttons." | D-UXC 2.2 |
| Grid | Align focusable objects in a grid, not diagonally. | D-UXC 1.4, D-PRI |
| Grid movement | Focus goes to the nearest item in the pressed direction. Distance is measured from the middle of each item. The start point is remembered. | D-IN |
| No loop | Focus does not wrap. It stops at the first or last item. | D-IN |
| Scroll | Away from the list end, focus moves and content stays. At the end, focus moves and content scrolls the opposite way. A page also names "Fixed Focus" (focus fixed, list scrolls). | D-IN, D-APPS |
| Scroll indicator | Required when a list exceeds one page. Bar shows 2 s on page open, 1 s after scrolling stops; sits at the right or bottom edge of the active list. | D-UXC 1.2, D-APPS |
| Edge items | No other selectable area at the top or bottom of a vertical list, or left or right of a horizontal list. | D-UXC 1.3 |
| Tabs | Moving from categories into a list focuses the first item. Back to categories focuses the current category. Re-entering restores the last item. | D-IN |
| Key repeat | "Movement accelerates when held down." No timing, no rate. | D-IN |
| Long press for apps | Only the pairs in 1.1. Hold timing is not documented. | RC |
| Disabled items | Show translucent but can still get focus. Ignore input or show a message. | D-IN |
| Test cases | Focus never disappears. Keys that cannot move focus are inactive at list edges. No double focus. UI stays right with repeated arrows. | CL-COM CO-UI-04, CO-UI-09 |
| Response time | "App responds within 30 seconds at most." No per-key limit. Samsung's design page says control feedback must be "instant and distinct". | CL-COM CO-GE-01, D-PRI |
| Remote key checks | All remote keys must work, "keys not in the app description do not respond." No flicker. | CL-COM CO-US-01 |

Not documented: a spatial navigation library or API, a CSS focus ring size, a key repeat rate, a time limit per key press.

---

## 3. Layout

| Topic | What Samsung states | Source |
|---|---|---|
| Base resolution | UHD TV app: 1920x1080 (16:9). FHD TV: 1280x720. Design at 1920x1080 for all. | RES, D-APPS, FAQ-OTH Q5 |
| Scaling | App larger than the TV's standard is "automatically resized". Non-16:9: "scaled by reducing the horizontal dimension to 1920 px", which can give whitespace or scroll bars. 16:9 is required for publishing. | RES |
| Other resolutions | Set `<meta name="viewport" content="width=1600, user-scalable=no">`. Samsung warns of distorted graphics. | RES |
| 4K | The app canvas stays 1920x1080. 3840x2160 is a video size (search summary of the specifications page). Not read in full. | https://developer.samsung.com/smarttv/develop/specifications/general-specifications.html |
| Video plane | AVPlay always uses 1920x1080 coordinates and is not scaled with the page. | RES |
| 21:9 | Default 16:9. Opt in with metadata `http://tizen.org/metadata/app_ui_type/base_screen_resolution` = `extensive`. Only the "23TV_PREMIUM2" model group (2023); "23_OSCARS_GMT9" also supports 32:9. Needs `<meta name="viewport" content="width=device-width"/>` and a responsive layout. A fixed 16:9 app on 21:9 is aligned left. | R219 |
| Safe area, overscan, margins | Not documented. The Apps Screen page "doesn't mention margins or safe areas". Only the legacy 2013/2012 pages hint at a title area and a key guide area, not read in full. | D-APPS |
| Grid dimensions | Not documented (no column count, gutter or tile size). | D-APPS |
| Viewing distance | 3 m (10 ft). Enlarge text and elements for it. | D-PRI |
| Font | One UI Sans, weights 200, 300, 400, 600. Line spacing 1.2x or 1.4x the font size. The size table is in an image (Figure 5) that the text does not give. "Not smaller than the smallest recommended size." Minimum size in px: not verified. | D-APPS |
| Fonts per screen | "Too many font styles on the same screen" must not be used. | D-UXC 1.5 |
| Colour and contrast | Not documented (no palette, no contrast ratio). | D-PRI |
| Animation | "Excessive motion interactions should not be required." No duration or easing. | D-UXC 1.10, D-PRI |
| Loading indicator | Required when a task takes 100 ms or longer. Image plus accurate message; progress bar if possible. Centre of screen, or centre of the loading item. Text only is allowed if animation would slow the task. | D-APPS |
| Launch time | First page within 10 s of icon click, 5 s ideal. | CL-MAN |
| Image sizes | App icon in Seller Office 1920x1080 ("must"). The 117x117 icon is for testing only. No guide on in-app image sizes. | D-UXC 1.1, D-QA |
| Popups | Message and Action popups close after 60 s of no input. Toast 3 s. PIN and unusual info: no auto close. A Message popup has a close button as the last (rightmost or bottom) button. Popup dims the rest of the screen. | D-APPS |
| Information load | Reduce total visual information. Group similar information. Use consistent UI patterns with Samsung Smart TV. | D-UXC 1.6 to 1.8 |

---

## 4. Media app UX

| Topic | What Samsung states | Source |
|---|---|---|
| Player controls required | "On-screen playback controls must be provided." All buttons selectable with four direction keys and SELECT. All remote playback keys must work. | D-UXC 3.1 to 3.3 |
| Reason | On the Smart Remote the only playback key is Play/Pause. | D-MP |
| Video controls | Play/Pause, Rewind (back 10 s), Fast Forward (forward 10 s), Previous, Next. Previous and Next are dimmed when there is no video. | D-MP |
| Hidden controls | Left or Right skips 10 s and shows controls with the progress bar focused. Select, Up or Down shows controls with Play/Pause focused. Play/Pause toggles and shows controls with Play/Pause focused. | D-MP |
| Hide delay | Controls hide 5 s after the last input. | D-MP |
| Standard remote | Physical Play, Pause, Rewind, Fast Forward, Previous, Next. Any press shows controls with the matching button focused. | D-MP |
| Music player | Section "Playing Music" lists only the parts of the screen: playing music, related information, playback status area, control buttons, playlist. It gives no rules, sizes or key behaviour. | D-MP |
| Video test cases | Stop returns to the small screen or previous menu. Pause does not close the video. Time display shows current, remaining and total. Progress bar starts at the start. On a failed stream show an error or loading banner. The 2015 Smart Remote may need two Play/Pause clicks. None of the 24 cases covers music. | CL-VID |
| Volume and mute | Volume keys must not close playback or toggle mute. Mute must persist. Mute state must be kept when entering and leaving the app. | CL-VID VI-SO-01, CL-COM CO-SO-02 to 07 |
| Playback during Smart Hub or other app | Resume in the same state, or show the previous page. | CL-COM CO-MT-01 |
| Multitasking | The app must save state and hide. On `visibilitychange`, handle "the same as the Return key" during media playback (for example stop playback and go back). On resume, check the network and re-validate sessions. | MT |
| Multitasking by TV year | Tizen 4.0 (2018): only the 18TV_PREMIUM group. Tizen 3.0 (2017), 2.4 (2016), 2.3 (2015): all groups (2.3 without 15_CLIENTDEV). 2019 and later: specific groups only. Low-memory models may not support it. Models without it end the app on the Smart Hub key. | MT, CL-COM CO-GE-07 |
| Background audio | Not documented. The Multitasking page says so itself in effect: "Not covered: audio playback while the app is in the background". No test case covers it. | MT, CL-COM |
| Screensaver | Must not appear during video playback (mandatory). Audio screensaver rules: see `research.md`. | CL-MAN |
| Volume keys | By default control only TV volume. `TVAudioControl` lets an app control volume. Audio output device cannot be detected. | FAQ-OTH Q13 |
| Now-playing OSD, mini-player, lyrics, queue | Not documented. | none |

---

## 5. Store approval rules that shape the design

| Rule | Source |
|---|---|
| Review checks mandatory features and policy. Areas: Generals, Accounts, Connection, Media Playback, Multitasking, Performance, Privileges. | CL |
| General: no errors, crashes, freezes. | CL-MAN |
| Network loss must show a notification popup. App must not hang on launch if the network is down; Return must work. The message clears on reconnect. | CL-MAN, CL-COM CO-CN-01, CO-CN-02 |
| Loading or buffering must show an indicator. Return or Stop removes it. Keys pressed while loading must not lock the app. | CL-COM CO-CN-03, CO-US-02 |
| HTTP errors: "a clear error message explaining what the user should do or whom to contact". | CL-COM, D-UXC 4.6 |
| Exit and Return rules in 1.4. | TERM, FAQ-UI, CL-COM |
| Exit dialog on the home page is mandatory. Build it in HTML. | TERM |
| Help bar key order (if used): colour keys, playback keys, Tools, arrows, Enter, Return. | CL-COM CO-UI-02 |
| Unassigned colour keys must do nothing. Unlisted keys must not respond. | CL-COM CO-US-07, CO-US-01 |
| Empty search shows "no search results". | CL-COM CO-SE-01 |
| Text input: no crash at the IME limit or with special characters; text stays in the box. | CL-COM CO-KI-01 to 04 |
| UX Checklist: failing a requirement "may lead to rejection". The page does not mark which items are requirements. The icon size item says "must". | D-UXC |
| UI description: Samsung names a screenshots-only description (no function text) a frequent rejection cause. Test accounts must be supplied. | SO |
| Ads: under-declaring in-app ads can lead to rejection. | search result for https://developer.samsung.com/tv-seller-office/guides/applications/entering-application-information.html (not read in full) |
| Content and age rating: no violence, porn or abusive language. 18+ apps cannot be published in Korea, Saudi Arabia, UAE. | https://developer.samsung.com/tv-seller-office/checklists-for-distribution/age-rating.html (search summary, not read in full) |

---

## Samsung sample app facts

- `SamsungDForum/SampleWebApps-PlayerAvplay` registers each key with `tizen.tvinputdevice.registerKey(keyName)` and listens to `keydown` by `keyCode`. It does its own focus with an `active` class. The sample has no spatial navigation helper and no safe area. (SAMPLE, `js/keyhandler.js`, `js/navigation.js`).
- Its `config.xml` sets `required_version="2.3"`, privilege `tv.inputdevice`, `hwkey-event="enable"`, `background-support="disable"`. Samsung's text does not explain `hwkey-event` on the pages read. (SAMPLE `config.xml`)
- Samsung has no sample music player in the repos listed (`SamsungDForum`, `Samsung`). The "Smart View SDK Default Media Player 2.0" sample casts video, audio and photo from a phone (https://github.com/SamsungDForum/SmartViewSDKDefaultMediaPlayer2.0).

---

## Not verified

1. Minimum font size in px (Figure 5 of D-APPS is an image).
2. Safe area, overscan, margins: no Samsung page states them. Legacy 2012/2013 layout pages not read.
3. Focus ring size, colour, contrast, scale. Key repeat rate. Long-press time.
4. Which keys the platform reserves (Home, Power, Smart Hub, Source, Volume, Mute). Only the FAQ rule "do not register keys the platform handles" exists. Whether `VolumeUp` and `VolumeMute` can be registered and still change TV volume.
5. Whether a TV or remote of 2018 and later sends `MediaTrackNext` / `MediaTrackPrevious` other than as the long press of Fast Forward / Rewind on the basic remote.
6. How a page learns that the user moved from keys to pointer or back. Whether the cursor shows in Smart Remote pointer mode on every model.
7. Whether in-app voice control (`tizen.voicecontrol`, `webapis.voiceinteraction`) works on 2018 TVs (FAQ says no, API pages say yes from Tizen 4.0 and 6.0).
8. The Smart Remote model list per year. RC says "Samsung UHD TVs" only.
9. Full text of the Seller Office pages (ads, age rating) and the 2012/2013 legacy layout pages: seen as search summaries only.
10. The Tizen 4.0 behaviour of each TV-year rule. Samsung rarely gives a year. Test on the NU7090 (2018).
11. Audio in the background and playback while the app is hidden: no Samsung statement.
12. `docs.tizen.org` TV profile pages were not fetched. The tizen-docs repo (https://github.com/Samsung/tizen-docs) lists a `tizen.inputdevice` namespace in one page; the TV API uses `tizen.tvinputdevice`.

---

## Impact on the music tab (proposals, not decisions)

1. Keep Back (10009) and the four arrows plus Enter unregistered; do not try to register them. Register only the media keys the music tab uses: `MediaPlayPause`, `MediaPlay`, `MediaPause`, `MediaStop`, `MediaFastForward`, `MediaRewind`, `MediaTrackNext`, `MediaTrackPrevious`. Use `registerKeyBatch` and check the names with `getSupportedKeys()` first. Never register `Exit` or volume keys. ChannelUp and ChannelDown stay registered: the Library pages with them.
2. Handle `MediaPlayPause` as the main key. The Smart Remote has no other playback key, so every action needs an on-screen button reachable by arrows and Enter (D-UXC 3.1, 3.2).
3. Map `MediaTrackNext` / `MediaTrackPrevious` to next and previous track. Map `MediaFastForward` / `MediaRewind` to seek by 10 s, as Samsung's video pattern does. Remember the basic remote may send the track keys only on a long press.
4. On the now-playing screen, copy Samsung's video pattern: with controls hidden, Left or Right seeks 10 s and shows controls with the progress bar focused; Select, Up or Down shows controls with Play/Pause focused; hide controls after 5 s. A 5 s timer on a music screen is a SamSUCKS choice. Samsung gives no music-specific timing.
5. Back handling: Back closes a popup first, then the queue panel, then returns to the previous screen. The Home screen exit popup stays an HTML popup. Do not stop music on Back from the music tab unless the user leaves playback (product choice). Samsung's multitasking page says to treat hide like Return during media playback, so stop or pause audio on `visibilitychange` hidden unless a test proves background audio works.
6. Focus: one visible focus, same style on every tile and button, distinct from "selected" (now-playing track). Use a grid, no diagonal layouts, no wrap at list ends, no clickable item at the ends of a scrolling list. Keep the existing rule of animating only `transform` and `opacity`.
7. Show a loading indicator (centre) for any load of 100 ms or more, such as album art or track lists. Show a Message popup with a cause and a fix when Plex or the network fails. Show a network-loss popup.
8. Layout on a 1920x1080 canvas, 16:9, with a minimum text size that you pick and test on the TV. Samsung gives no minimum, no safe area and no margins. A conservative margin and a size test on the NU7090 (2018) are needed. Cover art at exact pixel size follows the existing performance rules.
9. Plan for the pointer: arrow buttons on horizontal rows, visible Back and Exit buttons, large click areas. Or disable the pointer with `pointing-device-support="disable"` (product choice; this drops pointer users).
10. Do not plan around voice commands or Samsung's music player design. Samsung publishes neither for apps on 2018 TVs. Use `aria-label` on buttons so the voice guide reads them.
11. For the "Not verified" items 3 to 6, add a short test list for the TV: key codes seen on the NU7090 remote, whether track keys arrive, what a long press does, whether Volume registered keys block TV volume.
