# Research brief: where else could a "phone camera + TV" app win?

## Goal
Find the best app opportunities, in any field, for the system we've already proved:
- **The phone camera tracks a person's body and hands.**
- **A web page on the TV shows the picture and plays the sound through the TV speakers.**

Search widely across industry, entertainment, art and culture, science, geography, food and cooking, sport, learning, wellbeing, and anything adjacent you find. Then narrow to a ranked shortlist with a clear top three: each with the smallest build that tests whether people want it, one success metric and a reason to stop. Brian builds for his family first and may sell later (App Store and Google Play).

## Audience for the output
Brian: a programme and delivery lead and vibe coder. He wants a clear recommendation he can challenge, and an output he can read in ten minutes.

## The system and its limits (labels kept; work within these)
- **How it works (Sourced: built and tested, repo CitizenAlpha/air-guitar, Ba-Dum Play on a TV):**
  - The phone runs MediaPipe body tracking in its browser on the device.
  - It sends small messages (positions, events) over a direct WebRTC link to a page in the TV's browser, which draws the picture and makes the sound.
  - Pairing is by QR code or a 4-letter code, with no accounts and no installs on the TV. Video never leaves the phone.
- **Measured on Brian's devices (Sourced, single runs):**
  - **iPhone 11 Pro Max:** tracking takes 13 ms per frame, 30 fps camera.
  - **Phone to TV link:** 13 ms round trip, nothing lost.
  - **TV (Hisense 55E6STUK, VIDAA browser):** reports 88 ms audio output delay; drew a heavy 2D scene at 37 fps at 1080p.
  - **moto g06 (budget Android):** 77 to 150 ms per tracking frame, so too slow for anything fast.
- **Estimate:** stroke to TV sound is about 180 to 260 ms. Brian's verdict on air drums: "bearable for fun, not musical".
- **Unknown, test before relying on them:**
  - whether hand open versus fist can be told apart reliably at sofa distance (about 2.5 m)
  - whether pinch or finger detail works at that distance
  - whether the TV browser runs WebGL 3D smoothly
  - how well tracking copes with several people at once

## Interaction building blocks (map every idea onto these)
- **Strong:**
  - where a hand or body part is in 2D
  - a pose held for half a second or more
  - big arm and body movement
  - slow deliberate strokes
  - counting repetitions
  - seated upper-body play on a sofa
- **Probably works (Unknown until tested):** open hand versus fist to grab and release, from the sofa.
- **Weak:**
  - instant sound from the player's own movement
  - fast precise timing
  - depth (pushing into or pulling out of the screen)
  - fine finger work at a distance
  - budget phones

## Design principle (score ideas against it)
**Prefer the TV leading and the player following, or slow manipulation where a fifth of a second of lag is invisible.** Ways to hide the delay:
- a delay measured once and subtracted (the app already has a microphone sound test)
- music and events scheduled ahead on the TV
- snapping actions to a beat or a grid
- judging over windows of time rather than single instants
- 2D input turned into a 3D result (for example a spinning pottery wheel shaped by hand height and reach)

## Scope
1. **A broad longlist of 30 to 40 ideas across all the fields named above.** For each, one line on the player experience and the building blocks it uses.
   - Example seeds to start from, not to limit:
     - pottery wheel
     - sorting and packing
     - stacking with physics
     - painting with hands
     - conducting
     - learning a routine step by step
     - virtual cooking: stir, chop, toss to a rhythm
     - exploring a globe or map by hand
     - handling museum objects
     - science demos with gravity or orbits
     - sport skills
     - industrial training: lifting technique, assembly sequences
   - Include the "boring but valuable" ideas too: work, training, accessibility, older adults.
2. **Market check, for the strongest ten.** Who already does it, on what (dedicated hardware, VR, phone mirrored to the TV, web) and at what price, plus what users complain about. Search the web and verify features rather than assume them. Note anywhere the incumbents rely on mirroring the phone to the TV, which reviewers often call laggy; that is our clearest difference.
3. **Score all ideas** in one table, each criterion 1 to 3:
   - delay tolerance
   - fit with the building blocks as they are today
   - appeal to Brian's family, plus wider appeal
   - gap against what exists
   - effort for a first slice
   - way to make money
   - risk: children's privacy (UK Children's code), health, medical or safety claims, licensing of music, brands or cultural objects, physical safety in a living room
4. **Bull and bear on the top eight:** the strongest case for and against each.
5. **Top three in depth.** For each:
   - the experience in five sentences
   - why delay doesn't spoil it
   - which building blocks it needs, and which Unknown it depends on
   - the closest competitors and the gap
   - the smallest testable slice on the existing code
   - the one metric that shows people want it
   - a kill criterion
   - the biggest risk
6. **Tests to run first.** The two or three quick technical tests (for example fist detection at sofa distance, WebGL on the TV) that would most change the ranking, each one hour or less.

## Constraints
- **Web first:** phone browser plus TV browser, TV speakers for sound. A native app only as a named later option.
- **Free tools and services for first slices.** Ask before any spending or account creation.
- **Prefer original or royalty-free content.** Name the licensing risk wherever brands, music or museum images are involved.
- **Children may use it:** no video upload, no accounts for children, collect only what the app needs.
- **Mid-range or better phones** for anything fast. Seated and slow ideas may still suit budget phones; say so where true.

## Method: Brian's AI Briefing Technique (keep each loop short)
1. **Assumption alignment** before the longlist. State the assumptions:
   - family first
   - children's ages Unknown (ask)
   - living room with the phone by the TV, sometimes a sofa
   - one tracked player to start

   Ask only what you can't find out.
2. **Bull and bear** on the shortlist. Commit to a top three with a confidence level and the strongest counterargument.
3. **Claim audit** before delivering. Label every factual claim (Sourced with a link, Prior context, Estimate, Inference or Unknown). Treat every score as an Estimate.

## Output
A document (a Claude doc if available) with:
- the assumptions and system limits, briefly
- the longlist grouped by field
- the scoring table
- bull and bear
- the top three in depth
- the tests to run first
- a final paragraph with the recommendation
- sources

Plain British English, no emojis or em dashes, reasoning before the conclusion, readable in ten minutes.
