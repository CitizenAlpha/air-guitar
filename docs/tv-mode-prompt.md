# Build brief: Ba-Dum wireless TV mode (one route for every phone)

## Goal
Play Ba-Dum with a phone placed next to the TV, **wirelessly**. The phone's front camera tracks the player and a big kit plays on the TV. It must feel immediate. Latency is the main risk, so design for it from the first slice and measure it, never assume it.

Placements to support:
- Phone in portrait, leaning against the skirting under a wall-mounted TV (low camera, looking up).
- Phone in landscape or portrait on a stand on the TV unit or a table.

**One integration route for all phones:** the phone runs Ba-Dum in its web browser (Safari or Chrome on iPhone, Chrome on Android) as the camera remote. The TV runs a receiver page in its own web browser. The two talk over the home Wi-Fi.

- No mirroring, no native-only features, no cables.
- The Android app for Google Play is the same web code in a Trusted Web Activity, so there's one codebase.
- A future iOS App Store app reuses the same code.

## Audience
Brian and his kids, who are also the testers. They play from 1.5 to 3 m away. Setup by a parent in under a minute, with no accounts and as little typing on the TV remote as possible.

## Context
- **Code today:** repo CitizenAlpha/air-guitar, published on GitHub Pages. Ba-Dum is a single web page, `drums/index.html`.
  - Tracking: MediaPipe Tasks Vision 0.10.14 PoseLandmarker lite. Hits come from the peak-speed logic in `updStick`. Sound comes from Web Audio. There's a test hook at `window.__bd`.
  - Don't touch `/`, `/trucks` or `/trucks-classic`.
- **Test harness:** `node tests/drums/run.mjs` (Playwright, simulated poses). Read `tests/drums/README.md`. Keep it passing and extend it.
- **Test TV: Hisense 55E6STUK** (2026 model). The spec claims below are Sourced from spec sites, not yet checked on the TV:
  - VIDAA U9.5 operating system
  - 60 Hz panel, Game Mode Plus
  - Weak built-in speakers, according to reviews
  - Unknown, and the main risk: what the VIDAA browser supports (WebRTC DataChannel, WebSocket, Web Audio, canvas performance at 1080p or 4K), and how easily a page can be opened and bookmarked with the remote.
- **Phones:**
  - iPhone 11 Pro Max. Chrome on iPhone uses WebKit, so it behaves like Safari (Inference, check this).
  - Motorola moto g06, 4 GB RAM. Sourced from spec sites:
    - Helio G81 chip with a Mali-G52 MC2 graphics processor
    - Android 15
    - 8 MP front camera, video up to 1080p at 30 fps
  - **The g06 is the performance floor.** Tracking may run below 30 fps (Estimate), and the harness shows a wrong drum at 20 fps for big strokes. Design and tune so the g06 plays acceptably.
- **Google Play:** Brian's personal account was created 9 November 2026 (Prior context).
  - A production release needs 12 testers opted in for 14 continuous days. Sourced: Play Console Help.
  - Family use only needs an internal or closed test (Inference, check this).

## Design
1. **Phone senses, the TV displays and plays.** Pose tracking and hit detection stay on the phone. The phone sends tiny messages:
   - hits: piece, velocity, phone timestamp, sequence number
   - stick positions: up to 30 Hz

   The receiver page draws the full-screen landscape kit at TV resolution, whatever the phone's orientation, and makes the sound. Video never leaves the phone.
2. **Transport, same on every phone:**
   - **Preferred:** WebRTC DataChannel, peer to peer on the home Wi-Fi.
     - Settings: unordered, `maxRetransmits: 0`.
     - Each hit is sent two or three times with an id and de-duplicated on the receiver. A late hit is worse than a lost one.
   - **Fallback, if the VIDAA browser lacks WebRTC:** a WebSocket relay through a small hosted server. It's the same message format with a different pipe, and it works in any browser with WebSockets. Expect more latency (Estimate: plus 20 to 80 ms, depending on server location). It needs a free hosting tier, so ask Brian before creating any account.
   - **Signalling** for WebRTC: through a free broker (for example PeerJS cloud). Record the dependency and what happens if it's down.
3. **Pairing:** the TV page shows a big QR code and a 4-character code. The phone scans it or types the code. The TV should remember the page as a bookmark so setup the next time is one click. No accounts.
4. **Audio is a setting, chosen by measurement:** TV (bigger sound, adds the TV's delay) or phone speaker (quickest). Recommend Game Mode Plus.
5. **The phone in remote mode does as little as possible:** no kit drawing, just status, a small low-rate mirror and a big Recentre button. Camera at the lowest resolution that keeps tracking accurate. Wake lock, and a watch for thermal slowdown.
6. **Keep today's single-device mode working exactly as it is.** TV mode is an addition, chosen from the start screen ("Play on TV").

## Latency: designed in from the start
- **Budget (Estimate, to be refined by measurement):** motion to sound under 100 ms, motion to TV picture under 150 ms. Break it down per stage: camera frame, inference, hit decision, transport, TV audio, TV picture.
- **Measure the phone-only pipeline first on both phones.** The hit fires when the stroke slows (`vy < 1`), after peak speed, so part of the delay may already be on the phone.
- **Built-in measurement tools:**
  - a debug overlay (`?debug`): camera fps, inference time, dropped frames, link round trip and jitter, message loss
  - a microphone loopback test: the phone triggers a click on the TV and times when its microphone hears it
  - a slow-motion video method for the picture delay
- **Try only if the measurements justify it:** firing at peak speed, scheduling sound against a synced clock, lower camera resolution, frame skipping.

## Constraints
- **Free first.** Ask Brian before spending money or creating any account.
- Pushes to `main` go live on GitHub Pages; Brian has approved pushing to this repo.
- **Android:** a Trusted Web Activity built by GitHub Actions (no Mac needed), delivered through a Play internal or closed test.
- **Privacy:** the camera is used on the device only and nothing is collected.

## Before building: three loops (keep each short, then wait for Brian)
1. **Assumption alignment:** same Wi-Fi for the phones and the TV, router device isolation, the phones' OS versions. Ask only what you can't find out yourself.
2. **Bull and bear:** WebRTC against a WebSocket relay, and the choice of signalling service. Give a clear recommendation with a confidence level and the strongest counterargument.
3. **Claim audit:** label every claim (Sourced, Prior context, Estimate, Inference or Unknown) and check the ones the design depends on.

## Slice 0: free checks that decide the transport
1. **Phone speed:** a `?debug` overlay on today's Ba-Dum showing camera fps, inference time and dropped frames. Brian runs it on the iPhone and the g06. If the g06 can't hold about 20 fps, fix tracking speed first.
2. **TV browser check page** (for example `/drums/tvcheck/`). On the Hisense screen it shows:
   - support for WebRTC DataChannel, WebSocket, Web Audio and canvas
   - the frame rate at 1080p
   - a QR code to link a phone, then the round trip and jitter over the link

Record the results in a test matrix: phone, transport, audio route, measured latency, pass or fail. Then confirm the transport for slice 1.

## Slice 1
"Play on TV" from both phones' browsers, paired with the receiver page on the Hisense, with the debug overlay and the loopback test. Then the Android Trusted Web Activity through a Play test track.

## Tests and evidence
- Extend the Playwright harness:
  - the receiver layout at 1920x1080 and 3840x2160
  - remote and receiver pages linked locally: correct drums, no duplicates, loss and reordering handled, reconnecting
- Screenshots before every push.
- State exactly what was tested and how. Real latency numbers come only from Brian's devices; never present simulated numbers as real ones.

## Parked
Double triggering, where two taps sound as three hits, is a known issue. Don't fix it here unless Brian asks, but keep the harness's "exactly one hit per stroke" checks passing.

## How Brian works
Plain British English, lean answers, no emojis or em dashes. Reasoning first and the conclusion last, with claims labelled. Say exactly what was tested. Ask before spending money or doing anything irreversible beyond pushing to this repo.
