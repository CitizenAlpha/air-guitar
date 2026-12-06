# Third-party software and media

## Kept in this repository

| Item | Where | Licence | Source |
|---|---|---|---|
| PeerJS 1.5.5 | `drums/tvcheck/vendor/peerjs-1.5.5.min.js` | MIT, (c) 2015 Michelle Bu and Eric Zhang | https://github.com/peers/peerjs |
| qrcode-generator 2.0.4 | `drums/tvcheck/vendor/qrcode-2.0.4.js` | MIT, (c) 2009 Kazuhiko Arase | https://github.com/kazuhikoarase/qrcode-generator |
| Ultimate Modular Men and Women packs (Feb 2022), Quaternius | `trucks/models/people/` | CC0 1.0 (public domain) | https://quaternius.com |
| Sky HDRIs, Poly Haven | `trucks/sky/` | CC0 1.0 (public domain) | https://polyhaven.com |
| Textures (grass, rockyGround, sand), Babylon.js Assets | `trucks/tex/` | CC BY 4.0 | https://github.com/BabylonJS/Assets |

The Babylon.js textures are used under the Creative Commons Attribution 4.0 International licence (https://creativecommons.org/licenses/by/4.0/), credit to the Babylon.js team. They were changed: made tileable and turned into detail maps, plus one normal map. Provided as is, without warranties.

The Quaternius models were converted to compressed glTF (meshopt) with unused animations removed. The Poly Haven skies had trees and buildings painted out.

## Loaded from other services when the page runs (not stored here)

| Item | Version | Licence | Loaded from |
|---|---|---|---|
| MediaPipe Tasks Vision | 0.10.14 | Apache 2.0 | cdn.jsdelivr.net |
| MediaPipe hand and pose models | float16 v1 | Google's terms, see the model cards linked from https://ai.google.dev/edge/mediapipe | storage.googleapis.com |
| three.js and add-ons | 0.160.0 | MIT | cdn.jsdelivr.net |
| hls.js (BBC radio on browsers without built-in HLS) | 1.7.4 | Apache 2.0 | cdn.jsdelivr.net |
| Fonts: Alfa Slab One, Bowlby One, Chakra Petch, Nunito, Pacifico | | SIL Open Font Licence 1.1 | fonts.googleapis.com |

## Other content

- BBC radio in H&H Travel Sim plays the BBC's own public live streams when a player picks a BBC station. Nothing is copied or stored, and the game is not connected with or endorsed by the BBC. The stream addresses are unofficial and can change.
- Truck makers, airlines and liveries in H&H Travel Sim are invented. Brighton seafront is modelled from the author's own photos.
- All sounds (drums, guitar, engines, made-up radio stations) are synthesised in the browser; the repository holds no audio files.
