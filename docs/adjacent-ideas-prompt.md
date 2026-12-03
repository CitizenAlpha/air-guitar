# Research brief: what else can the Ba-Dum TV system do well?

## Goal
Find and rank app ideas that use the system we've already proved: **a phone's camera tracks a person's body, and a TV in the same room shows the picture and plays the sound through its own speakers.** They have to work well despite the system's delay, which is too large for live drumming. Recommend the top three, each with the smallest build that would test whether people want it, and a clear reason to stop if they don't. Brian may build one as a family app first and sell it later (App Store and Google Play).

## Audience for the output
Brian: a programme and delivery lead, and a vibe coder building small apps for his kids and for possible future sale under Expertilise. He wants a clear recommendation he can challenge, not a balanced list.

## What we know about the system (labels kept)
- **How it works (Sourced: built and tested in repo CitizenAlpha/air-guitar, `/drums/?tv` and Play on a TV):** the phone browser runs MediaPipe pose tracking on the device and sends only small messages (events and positions) over a direct WebRTC link to a page in the TV's web browser. The TV page draws the picture and makes the sound. Pairing is by QR code or a 4-letter code, with no accounts. Video never leaves the phone.
- **Measured on Brian's devices (Sourced, single runs):**
  - **iPhone 11 Pro Max:** tracking takes 13 ms per frame on a 30 fps camera.
  - **Firing a hit:** a hit fires 33 ms (median) to 85 ms (95th percentile) after peak stroke speed.
  - **Link:** phone-to-TV round trip 13 ms median, with 0 of 300 messages lost.
  - **TV (Hisense 55E6STUK, VIDAA browser):** WebRTC works; the browser reports 88 ms audio output latency; it drew a heavy test scene at 37 fps at 1080p.
  - **moto g06 (budget Android):** tracking takes 77 to 150 ms per frame, so about 10 fps at best. Too slow for fast movement.
- **Estimates and Brian's own verdict:**
  - Stroke to TV sound is about 180 to 260 ms (Estimate). Brian's verdict from playing drums on it: "bearable for fun, not musical".
  - Phone speaker sound would be about 60 to 90 ms (Estimate), but Brian wants the TV speaker.
- **What the system is good at (Inference):** big body movements, poses, counting, following along, room-scale play, privacy (no video upload), and setup with no installs on the TV.
- **What it's bad at:** instant sound from the player's own movement, fine finger detail, fast precise timing, and budget phones.

## The design principle to test ideas against
- **Avoid "the player triggers, the TV must respond at once":** live instruments, hitting a target at speed, and fighting games all suffer from the delay.
- **Prefer "the TV leads, the player follows":** dance, exercise, copy-the-pose, conducting, quizzes, story games. The music and visuals are scheduled ahead, and the player is judged against them. The system's delay can be measured once (for example with the phone microphone) and taken off the judging, so it disappears.
- **Other ways to hide the delay:**
  - quantise to the beat: anything the player triggers sounds on the next beat of a track already playing
  - judge over windows of time rather than single instants
  - give feedback with slow, satisfying visuals rather than sharp clicks
- **Rate each idea on how much delay it tolerates:** under 100 ms, 100 to 250 ms, or 250 ms and over.

## Scope
1. **A longlist of 15 to 25 ideas across these areas:** kids' active play, family and party games, dance and music (including conducting, DJ-style effects on a playing track, rhythm games with latency compensation), fitness and exercise coaching, learning (letters, numbers, languages, PE), wellbeing and stretching for desk workers, and accessibility. Also anything adjacent the research turns up.
2. **The existing market, for the strongest areas.** Who already does camera-to-TV movement apps, and how: dedicated cameras, phone cameras with casting, phone-as-controller with a browser on the TV. Their pricing and reviews, and what users complain about. Search the web. Products to check include Just Dance Now, Nex Playground and Active Arcade, and any phone-camera fitness or dance apps. Don't assume their features: verify them.
3. **Score every longlisted idea** on:
   - delay tolerance
   - fit with the proven system, including working on a mid-range phone
   - appeal to Brian's kids and families
   - competition and difference from it
   - ways to make money: one-off price, subscription or free
   - build effort for a first slice
   - risk: children's privacy rules, health or fitness claims, licensed music and copyright, safety when moving in a living room

   Show the scores in a table.
4. **Top three in depth.** For each:
   - the player experience in five sentences
   - why delay doesn't spoil it
   - what the closest competitors don't do
   - the smallest testable slice, built on the existing code, plus the one metric that shows whether people want it
   - a kill criterion
   - the biggest risk
   - whether it needs anything we don't have, such as licensed music, a second phone, or a native app
5. **Delay toolkit.** A short list of the techniques that make the top three work (measured offset, scheduled audio, beat quantising, judging windows, prediction), with which idea uses which.

## Constraints
- **Web first:** the phone runs in Safari or Chrome, and the TV runs in its browser. A native app is a later option only, and must be named as such where an idea needs it.
- **Free tools and services for a first slice.** Ask before any spending or account creation.
- **Licensed music is a known cost and legal risk.** Prefer original or royalty-free music, or generated beats.
- **Children use this:** no video upload, no accounts for kids, and no data collection beyond what the app needs to work.
- **Don't recommend ideas that need budget-Android-level performance to be fast,** unless the movement is slow.

## Method: Brian's AI Briefing Technique (keep each loop short, then wait for Brian)
1. **Assumption alignment** before the longlist. List the key assumptions, for example: family use first, kids aged roughly 6 to 12 (Unknown, ask), the living-room setup, and monetisation later. Ask only what you can't find out.
2. **Bull and bear** on the shortlist. Give the strongest case for and against each of the top five, then commit to a top three with a confidence level and the strongest counterargument.
3. **Claim audit** before delivering. Label every factual claim (Sourced with a link, Prior context, Estimate, Inference or Unknown). Don't present competitor features or market sizes as fact without a source.

## Output
A document (a Claude doc if available, otherwise Markdown) with:
- a one-paragraph recommendation at the end, carrying the conclusion
- the longlist table
- the top three in depth
- the delay toolkit
- sources

Plain British English, no emojis or em dashes, reasoning before the conclusion. Keep it short enough to read in ten minutes.
