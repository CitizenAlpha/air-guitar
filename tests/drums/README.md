# Ba-Dum tests

Headless checks for `/drums/`. No camera needed: `sim.js` feeds synthetic MediaPipe pose landmarks through `window.__bd.processPose` on a clock it controls, so every run is repeatable.

## Run

```
node tests/drums/run.mjs            # full run, about 10 s
node tests/drums/run.mjs --quick    # fewer stroke combinations, no hit maps
```

Needs Node 18+, Python 3 and Playwright with Chromium (`npm i -g playwright && npx playwright install chromium`). The runner serves the repo with `python3 -m http.server` on a free port and launches Chromium with `--use-angle=swiftshader`. Exit code is 1 if any check fails.

Output goes to `tests/drums/out/` (git-ignored): `report.md`, `report.json`, screenshots at laptop (1280x800), iPhone landscape (844x390 @3x) and iPhone portrait (390x844 @3x), and hit maps.

## What it checks

- Layout: kit fits across the screen and sits below the control bar, per viewport.
- Touch and keyboard: each drum centre and each key plays the right drum.
- Strokes: a stroke whose stick tip peaks on each drum centre plays that drum exactly once (both hands, normal and big strokes, 30 and 20 fps).
- Cymbal follow-through: big and huge strikes on crash and ride give one cymbal hit only.
- Speed: 8 snare strokes at 300 and 250 ms apart give 8 hits.
- Groove: hi-hat 8ths, snare on 2 and 4, foot kick on 1 and 3.
- No false hits: still hands with 2 and 4 px tracking noise, slow sweeps, a hand appearing over a drum.
- Tracking dropout mid-stroke recovers.
- Notes only (not pass/fail): gentle strokes, 200 ms repeats, 8 px noise, hit-map counts.

## How the simulation works

- Grip positions are given in kit units. `sim.js` learns the grip-to-kit mapping from the app itself (`probe()`), so changing `AX`, `AY` or calibration does not break the tests.
- A stroke is a cosine down-stroke, hold and return. `strokeAt(hand, target)` solves for the grip aim so the stick tip is on `target` at peak downward speed, which is where the app decides the hit.
- Hands: `L` is `sticks[0]` (screen left, stick tilts right), `R` is `sticks[1]`.
- Stick strokes at the kick aim at its narrow zone centre (y 0.95, from `zone()` in the app).

## Hit maps

`laptop-4-hitmap-L.png` and `-R.png` stroke a 0.15 grid over the whole kit. Each dot is the stick tip at peak speed, coloured by the drum that sounded. Use these to see the effect of tuning zones and thresholds.

Limits: the poses are idealised. Real MediaPipe noise, latency, dropped frames and a child's movement are not modelled beyond the noise and fps variants above, so passing here does not show it plays well in front of a real camera.

## TV check (`/drums/tvcheck/`)

```
npm i peer                       # local pairing server for the test (once)
node tests/drums/tvcheck.mjs     # TV page at 1920x1080 + phone page, paired locally
```

Opens the TV check page and the phone page in headless Chromium, pairs them through a local PeerServer (the live pages use the free PeerJS cloud server), and checks: pairing, WebRTC and WebSocket presence, sound on with OK, the no-resend data channel, round-trip measurement shown on the TV, the beep test and the reported network path. Numbers here are from one machine talking to itself, not from a real TV or phone.

## TV mode (`/drums/?tv` on the TV, Play on a TV on the phone)

```
node tests/drums/tvmode.mjs      # TV page at 1280x720 @1.5 (the Hisense's browser size) + phone page, paired locally
```

Checks: `/tv` opens the receiver; 8-character code and QR shown; an unused code is replaced after 5 minutes (simulated by back-dating it); OK turns sound on; QR pre-fills the code on the phone; a second phone is turned away while the first is playing; messages of the wrong kind or with bad values are ignored; OK turns sound on; QR pre-fills the code on the phone; linking hides the pairing screen; phone messages show on the TV; one simulated stroke per drum on the phone sounds once on the TV in the same order (each hit is sent three times, repeats dropped); stick positions arrive and are drawn; link round trip measured; the TV returns to pairing within about 4 s when the phone disappears, and another phone can then link with the code on screen. `?nocam` on the phone links without starting the camera (tests only).

## Hand check (`/drums/handcheck/`) and the TV 3D check

- `run.mjs` checks the hand page's open/fist classifier on synthetic hands, and that a blocked tracking download ends in a clear message. Real accuracy at sofa distance can only be measured on a phone.
- `tvcheck.mjs` reports the TV page's new 3D (WebGL) row. Headless numbers are software rendering, not a real TV.

## Pairing security

- Codes are 8 characters from a 32-letter alphabet (about 1.1 trillion combinations), made with `crypto.getRandomValues`.
- The TV replaces a code that no phone has used within 5 minutes.
- One phone at a time: a second phone gets "already playing" while the first is linked. It can take over only after the first has gone quiet for 4 s (screen locked, tab closed), so a dropped phone can always be replaced.
- The TV only acts on the message types it expects, with values in range, and only from the linked phone. Video never leaves the phone.
- Not covered: anyone who can see the TV screen can read the code. Pairing goes through the free PeerJS cloud server, which sees peer IDs but not the drum messages (those go direct over WebRTC).
