<p align="center"><img src="docs/images/banner.webp" alt="Sakrand City: an open world in a real town in Sindh" width="100%"></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/code-MIT-a62b24" alt="Code: MIT licence"></a>
  <img src="https://img.shields.io/badge/three.js-WebGL%202-141c3f" alt="Three.js, WebGL 2">
  <img src="https://img.shields.io/badge/TypeScript-strict-141c3f" alt="TypeScript, strict">
  <img src="https://img.shields.io/badge/languages-English%20%7C%20%D8%A7%D8%B1%D8%AF%D9%88%20%7C%20%D8%B3%D9%86%DA%8C%D9%8A-ffc35a" alt="English, Urdu and Sindhi">
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/contributions-welcome-1f5a42" alt="Contributions welcome"></a>
</p>

<h3 align="center"><a href="https://sakrand.learnandroid.dev">▶ Play now in your browser</a></h3>

# Sakrand City

An open-world browser game set in the real town of Sakrand, Sindh. No install and no server. You come home by bus, earn a living, and help bring back the town festival.

- **A real town:** 737 roads from OpenStreetMap, about 17,500 houses with real outlines, 42 landmarks and 129 real shops and offices.
- **36 missions:** 25 in the story and 11 for shops and drivers, plus 11 side jobs.
- **12 kinds of vehicle,** from a donkey cart to a sugar cane tractor and a painted truck.
- **People who talk:** story and street conversations are spoken in Urdu, Sindhi and English.
- **Streets with their own life:** tea is served, shops roll up their shutters, buses take people along, and there is cricket in the lanes.
- **Day and night, rain, dust storms** and power cuts.

| | |
|---|---|
| ![The roofed bazaar](docs/images/bazaar.webp) The roofed bazaar | ![Dargah Pir Zakri](docs/images/dargah.webp) Dargah Pir Zakri |
| ![The highway in a painted truck](docs/images/highway.webp) The highway in a painted truck | ![Driving at night](docs/images/night_drive.webp) Driving at night |
| ![Station Road in the evening](docs/images/junction.webp) Station Road in the evening | ![The town map with search and directions](docs/images/map.webp) The map, with search and directions |

<p align="center"><img src="docs/images/vehicles.webp" alt="The twelve vehicles: truck, rickshaw, bus, tractor with trolley, motorbike, police pickup, ambulance, van, car, chingchi, loader and donkey cart" width="85%"></p>

## Run it

Needs Node.js 22 or newer.

```bash
git clone --depth 1 https://github.com/SaadAhmed1122/sakrandgame.git
cd sakrandgame
npm install
npm run dev        # play while developing: open the printed address
```

For the finished build:

```bash
npm run build      # type-checks, then writes dist/
npm run preview    # serves dist/
```

`dist/` is a plain static site: upload it to any web host. **On a phone**, join the same Wi-Fi, open the "Network" address that the command prints, and hold the phone sideways.

Address options: `?q=low`, `?q=medium` or `?q=high` picks the graphics quality; `?dev` exposes `window.game` for tests.

## Voices, music and map

- **Conversation:** every line of the story is spoken in Urdu, Sindhi or English (Settings, Audio). Walk up to anyone in the street and press E to talk. Careless driving makes people shout. When you are free, friends phone with work: answer or let it ring, a missed call costs nothing.
- **Music:** three car radio stations with recorded songs by Kevin MacLeod, and a fourth with folk tunes written for this game. Recorded music also plays on the title screen and softly while walking.
- **Map:** drawn from OpenStreetMap data in the style of an online street map, light by day and dark by night: street names, true building outlines, search, distances, and Directions with the route, an estimate of the time and spoken turns while driving.

## Controls

| Action | Keyboard and mouse | Gamepad | Phone |
|---|---|---|---|
| Walk / drive | W A S D or arrows | Left stick, triggers | Left thumb stick / pedals and arrows |
| Look around | Mouse | Right stick | Drag on the right side |
| Sprint | Shift | L3 | Push the stick far, or the sprint button |
| Jump / handbrake | Space | A | Button |
| Crouch | C | R3 | Button |
| Talk, use, buy | E | X | Hand button |
| Get in or out | F | Y | Door button |
| Horn, lights, radio | H, L, R | L3, D-pad left, D-pad right | Buttons |
| Next song, answer the phone | N, Q | - | Tap the song name, tap Answer |
| Camera, map | V, M | LB, View | Eye button, tap the small map |
| Phone, photo | Tab, P | D-pad up, D-pad down | Buttons |
| Pause | Esc | Menu | Button |

Keys can be changed in Settings. Phones can steer with arrows, a wheel or by tilting.

## Battle

A second way to play, chosen on the title screen: 40 fighters jump from a plane over the real town, look for equipment, and the circle closes until one is left. The other 39 are computer players for now. The story, its saves and its rules are not touched, there is no blood, and the courtyards of the shrine and the mosques are closed to fighting.

| Do | Keyboard and mouse | Gamepad | Phone |
|---|---|---|---|
| Jump out, open the parachute, climb | Space | A | Arrow up |
| Fire, aim | Left button, right button | RT, LT | Red button, crosshair |
| Reload, fire mode | R, B | X, D-pad right | Reload button, mode on the weapon card |
| Weapons, bat, throwables | 1 and 2, 3, 4, 5 | Y, RB | Tap the weapon, throw button |
| Take, heal | E, H | X, D-pad up | Yellow button, plaster |
| Bag, message, map | Tab or I, T, M | D-pad left, D-pad down | Bag, speech bubble, small map |
| Crouch, run faster | C, Shift | R3, L3 | Arrow down, stick to the edge |

## Missions

| Chapter | Missions |
|---|---|
| 1 Arrival | Home by Bus, The Old Motorbike, Know Your Town |
| 2 Bazaar Life | Harmain Deliveries, Books Before the Bell, Mandi Morning, Rickshaw Rozi, Peace at Cinema Chowk |
| 3 Sugar Season | First Load, The Queue, Highway Run, Bypass Against the Clock |
| 4 Heritage | Visitors at the Dargah, Three Landmarks, The Station Sign |
| 5 University and Hospital | Exam Day, Clear the Road, Seeds of Change |
| 6 City in Trouble | Dust and Dark, Water in the Lanes, Gridlock at Nawabshah Mor, A Clear Road |
| 7 Sakrand Festival | Paint the Truck, Night Market, The Parade |
| Shops of Sakrand (any time, any order) | Morning Orders at Faqeer Mohammad, Sweets for the Wedding, One Small Stamp, Medicine Before Sunset, The Purse on the Bench, The Late School Van, Batteries for the Bazaar, A Calendar of Sakrand |

The game saves by itself at mission starts and ends and every minute while you are not wanted. The pause menu has manual slots. Saves live in the browser, so clearing site data deletes them.

## How it works

```mermaid
flowchart LR
  OSM[OpenStreetMap] --> C[City compiler<br>Python] --> P[(public/assets)]
  B[Blender scripts] --> K[Asset packer<br>Meshopt, WebP] --> P
  P --> R[Renderer<br>Three.js]
  I[Keyboard, touch, gamepad] --> S[Simulation<br>60 steps a second]
  S --> R
  S --> A[Sound and voices]
  S --> U[Interface<br>3 languages]
```

The simulation knows nothing about Three.js or the page, so a bot can play every mission in the tests. Details: [architecture](docs/ARCHITECTURE.md), [asset pipeline and performance](docs/ASSET_PIPELINE.md).

## How real data is used

- Roads, canals, the railway and named places come from OpenStreetMap (`scripts/data/compile_city.py` turns them into `game/data/city.json`): 737 roads and 42 places. Cinema Chowk, the Town Committee gate, the divider of Main Road and the paintings on the flyover follow street pictures.
- 129 real shops, offices, banks, schools and mosques stand at or near their real position, half of them within 7 m, the farthest 89 m away (`scripts/data/shops.txt`). Names and approximate positions were read from public map listings; the buildings, logos and people are invented.
- The houses (about 17,500) have the position, size and shape of real ones, from outlines that a computer traced from aerial pictures. Their heights, colours, doors, windows and yards are invented, and so are the other shops (about 3,900).
- The roofed bazaar lanes, Qingqi rows, vegetable carts, paving work and highway signs follow videos of the town, which were studied and not copied.
- Landmarks were modelled from the reference photos. The photos themselves are not used as textures. Parts that no photo shows are invented, such as the inside layout of the hospital and mill.

## Tests

```bash
npx vitest run                               # simulation, engine, UI and map tests
node tests/e2e/lifecycle.mjs                 # boot, drive all vehicles, pause, save, load, fail, retry, win, restart
node tests/e2e/start.mjs                     # the first start on a bad line: early menu, lost files, no connection
node tests/e2e/gossip.mjs                    # people in the street talk in Sindhi, with a bubble over the speaker
node tests/perf/profile.mjs medium --phone    # draw calls, triangles, memory and frame times (after npm run build)
node tests/e2e/touch.mjs                     # the same game with touch only
node tests/e2e/missions.mjs c1_m1 3 4        # a bot plays 3 missions in the browser at 4x speed
.venv/bin/python scripts/tools/check_lanes.py   # no solid prop stands in a driving lane
```

The browser tests use Google Chrome; set `CHROME=/path/to/chrome` if it is not in the usual macOS place.

## Known issues

- Names and approximate positions of the 129 real places were read from Google Maps listings, whose terms may limit reuse. The project is not connected with these businesses. If you own one and want it changed or removed, please open an issue.
- Some real places are missing, because no reliable position was found: several clinics and hospitals, and the Public Health Engineering office.
- Speed on phones was only imitated on a computer, with a small screen and a slowed processor. See [measurements](docs/ASSET_PIPELINE.md).
- Not yet tested on a physical phone, in Safari or in Firefox, or with a physical gamepad.
- Nobody has judged the music, the voices or the effects by ear. The checks only prove that each of them produces a signal.
- The voices are computer generated. No native speaker has checked the Urdu and Sindhi texts or the Urdu pronunciation. With Sindhi chosen, the story, the calls and the route guide are spoken by a computer voice. In a check against 24 sentences read by real people, its version was closest to the right sentence 11 times (chance: 1). Its 319 hand-written pronunciations and the 225 Sindhi translations need a native speaker's review. The model has one man and one woman; characters differ only in pitch, pace and a little mixing.
- The street talk is real recordings, read aloud rather than acted. The Sindhi readers are all men, so in Sindhi women are not overheard, and chats with them use the computer voices. The player therefore sounds different in chats with men in the street than in the story. The English and Urdu translations were not checked by a native speaker.
- Mission time limits were tuned with an automated player. They may be too easy or too hard for people; the minigames are probably too easy.
- Landmark signs are in English only. Shop signs are bilingual.
- Graphics quality changes only after a reload.
- `scripts/build_all.sh`, which rebuilds every model and texture from source, has not been run from start to end. The individual steps have.

- Rebuilding the models from Blender needs a folder of reference photos that is not in this repository, because the photos belong to other people.

## Contributing

Everyone is welcome, also without programming: a Sindhi or Urdu speaker, or somebody who knows the town, can fix what we cannot. Start with the [first steps](docs/FIRST_STEPS.md), [CONTRIBUTING.md](CONTRIBUTING.md) and [how to extend the game](docs/EXTENDING.md).

## Licence

The code and the models, textures and sounds made for this game are under the [MIT licence](LICENSE). Some parts have their own licence:

| Part | Licence |
|---|---|
| Map data (`game/data/city.json`, `public/assets/city.json`) | ODbL 1.0, © OpenStreetMap contributors |
| Music in `public/assets/music` | CC BY 4.0, Kevin MacLeod |
| Photos in `public/photos` | CC BY-SA 3.0 and 4.0 |
| Street voices | Mozilla Common Voice, CC0 |
| Fonts | SIL Open Font Licence 1.1 |

Full list: [CREDITS.md](CREDITS.md). The people and events are invented. The game is not connected with Rockstar Games.

More: [decisions](docs/DECISIONS.md), [story and design](docs/GDD.md), [building with AI](docs/AI_WORKFLOW.md).
