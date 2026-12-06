# Air instruments

Two camera-played toys. Single static pages, no build step, no server. Tracking (MediaPipe) runs on the device; sound is synthesised with Web Audio.

## Air Guitar (`/`)
Draw strings of light with your fingers and play them, using the front camera.
- Pinch and drag to stretch a string (or pinch with both hands and pull apart).
- Flick your index finger through a string to play it. Longer strings play lower notes.

## Ba-Dum (`/drums/`)
A drum kit you play from across the room with full-body tracking.
- Prop the phone sideways, step back until head, shoulders and hands are in the mirror.
- Hold hands over the drums for 3 seconds to line up the kit, then strike down to play.
- Hands up for cymbals, low and central (or stamp your foot) for the bass drum.
- Loop records two bars to jam over. Touch and keyboard (Space F H J K L G ;) also work.

## H&H Travel Sim (`/trucks/`)
A 3D truck game (three.js). Home menu, Settings, Customise (colours and company name), Truck garage, then a Europe map to pick a country, truck and job.
- Drive in cab or outside view; forward, reverse, steering, brake, lights, hazards, parking brake, horn, made-up radio stations.
- Follow the sat-nav to the green zone, stop, press Release cargo. Earnings are saved in the browser.
- Keys: arrows/WASD, Space brake, P parking brake, L lights, H hazards, R radio, B horn, C view, E release.
- Truck makers are invented (Scanner, Dan, Mammoth, Bolt, Nordic); no real brands or logos.
- Skies are photographed HDRIs from Poly Haven (CC0), with trees and buildings painted out so only the sky remains (`trucks/sky/`).
- Ground, road, gravel, rock and wall grain come from Babylon.js Assets textures (grass, rockyGround, sand), CC BY 4.0, https://github.com/BabylonJS/Assets, turned into tileable detail maps (`trucks/tex/`).
- People use Quaternius's Ultimate Modular Men and Women packs (CC0, https://quaternius.com): nine rigged outfits in `trucks/models/people/` (see the LICENSE.txt there), compressed with meshopt.
- Brighton seafront (terraces, hotels, shelters, lamps, prom, shingle, Palace of Fun, Marina blocks) is modelled from Brian's own photos of the seafront.
- Vehicles include the Horizon Tourer coach (passenger trips) and the Dash Express parcel van (invented H&H Express livery, no real brands).
- The Trail Tourer 4x4 is a tour-guide off-roader (big knobbly tyres, spare wheel on the rear door, roof rack and lamp bar). It takes 2 to 4 tourists on tours, keeps its speed off-road, and has a free-drive option.
- The countryside is filled beyond the road: forests in patches over the hills and mountains (conifers higher up) and villages out in the hills. Planes cross the sky in every country, with navigation lights at night, and house windows light up at night in a mix of lit and dark rooms.
- Get out (X, or the Get out button) when stopped: walk with the on-screen joystick or arrow keys, hold RUN (or Shift) to run, and walk back to your vehicle to get in. Fuel station shops are walk-in: buy food at the counter to top up your energy bar. Run out of energy and you faint, pay a small charge and wake at the nearest shop.
- On an airport run, park, get out and walk in through the terminal entrance: Sky Café (food for energy), a small security lane with a bag scanner and arch, seats, and Gate 1. Board the plane at the gate to fly it yourself: GO/REV (or Shift/Space) for power, joystick (or arrows) to climb and bank. Lift off at about 230 km/h, land gently anywhere, brake with REV, then Leave plane to return to the gate. A hard landing just resets you to the runway.
- Country roads: each world has up to three roads that leave the main road at a T-junction, wind out through the hills past a named village and rejoin the main road at a second T-junction. The longest is a motorway (two lanes each way, central barrier, faster traffic) with its own blue signs. More traffic on the main road too.
- Men and women in modelled outfits: casual, hoodie, suit, summer dress, beach wear, and hi-vis with hard hats for depot workers. Colours, hair and skin vary per person; feet are a realistic size. Some people in T-shirt weather wear baseball caps; fuel attendants wear green and a station cap.
- People out walking on the verges of the main road and country roads near you, in the vehicle or on foot (8, or 12 on Pretty; half at night). They step aside from a moving vehicle and stop to wave if you walk up to them.
- People dress for the weather: jackets and umbrellas held over the head in rain; jackets, woolly hats and scarves in snow, hail and the cold north; dresses, beach wear and sunglasses on sunny days in southern countries. Shop staff indoors dress normally.
- The Sherman Tank is a free-drive vehicle: no deliveries, it turns on the spot, crosses fields without slowing, has a tank-style cab (steel panels, 1940s dials, two steering levers) and fires harmless blanks (Fire button or T). The turret follows where you look.
- Settings > Driving rules > Realistic: crashes, speeding, wrong side and off-road driving bring a police car with sirens and a fine; big crashes bring an ambulance too.
- Each country has an airport run (for example Gatwick, Heathrow, Schiphol, Geneva, Nice): runway, terminal, tower and planes that take off and land. Airlines and liveries are invented.
- Drag the view to look all around, in both the cab and outside views; double-tap to look ahead again.
- The previous version is kept playable at `/trucks-classic/`.

Hosted with GitHub Pages from `main`, root folder.

## Privacy, security and credits
- [Privacy](https://citizenalpha.github.io/air-guitar/privacy.html): camera and microphone stay on the device; no accounts, analytics or cookies.
- [SECURITY.md](SECURITY.md): how to report a problem and what protections are in place.
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md): libraries, models, textures and fonts, with licences.
- Tests: `tests/drums/` (game and TV mode) and `tests/csp.mjs` (every page runs the same with its security policy as without, with no policy violations).
