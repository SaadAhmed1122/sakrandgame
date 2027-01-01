# Credits

**Map data:** © OpenStreetMap contributors, Open Database Licence (ODbL) 1.0, <https://www.openstreetmap.org/copyright>. `game/data/city.json` and `public/assets/city.json` are derived from it and stay under the ODbL.

**House outlines** in the whole town: [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints), [Community Data License Agreement, Permissive, Version 2.0](https://cdla.dev/permissive-2-0/) (the full text is at that address). Changes: cut out for Sakrand, moved into the game's coordinates, simplified, cut around lanes, shops and landmarks, large blocks divided, openings for small shops. Heights, colours, doors, windows, yards and the names of those shops are invented.

**Loading screen photos** (Wikimedia Commons; cropped, resized and converted to WebP; the edited versions keep the same licences):

| File | Subject | Author | Licence |
|---|---|---|---|
| `dargah-street.webp`, `dargah-front.webp` | Dargah Pir Zakri | ArslanShahh | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `house-view-1.webp`, `house-view-2.webp` | View From My House, View From Our House | Safdar Hisbani | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |

**Music:** "Jalandhar", "Old Road", "Vadodora", "Naraina", "Vadodora Chill Mix", "Mystery Bazaar", "Desert City", "Dhaka", "Lotus", "Hidden Wonders". All by Kevin MacLeod (<https://incompetech.com>), licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Changes: converted to 96 kb/s MP3 and adjusted in loudness.

**Sindhi street talk:** Mozilla Common Voice, Scripted Speech 28.0, Sindhi ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)). Single sentences read by volunteers, trimmed, levelled and put together into invented conversations. The volunteers did not say these things to each other. Nobody may try to find out who they are.

**Urdu street talk:** Mozilla Common Voice, Urdu, as packed in the dataset [HowMannyMore/urdu-audiodataset](https://huggingface.co/datasets/HowMannyMore/urdu-audiodataset). That page names no licence; Common Voice itself is CC0 1.0. Used in the same way as the Sindhi sentences, and the same rule about the volunteers applies.

**Story voices:** computer generated with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0) through [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT). Each character is a mixture of the stock voices; no real person was recorded or imitated. The model is not part of the game, only the finished recordings.

**Sindhi story voices:** computer generated with [sahillatif0/sindhi-tts](https://huggingface.co/sahillatif0/sindhi-tts) (Apache 2.0), a StyleTTS2 model which its author states was trained on the AI4Bharat Rasa dataset. The model itself is not part of the game.

**Sounds of engines, streets, weather and animals:** recordings from [Freesound](https://freesound.org), all released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Shortened, filtered, turned into loops and adjusted in loudness by `scripts/audio/build_sfx.py`.

| Recording | Title | Author | Used as |
|---|---|---|---|
| [71736](https://freesound.org/s/71736/) | Chrysler LHS tire squeal 01 (04-25-2009) | audible-edge | `skid` |
| [177754](https://freesound.org/s/177754/) | Thailand tuk tuk motorcycle taxi on board engine driving various stop start from exhaust left side on mic right side off mic | kyles | `rickshaw_run` |
| [202720](https://freesound.org/s/202720/) | Big diesel engine | vumseplutten1709 | `mill` |
| [237375](https://freesound.org/s/237375/) | Car Crash | squareal | `crash` |
| [248259](https://freesound.org/s/248259/) | Water in a canal | stondi | `canal` |
| [352870](https://freesound.org/s/352870/) | Footsteps Dirt Gravel | PotatokingXII | `step_dirt` |
| [353664](https://freesound.org/s/353664/) | Indian Auto rickshaw, start leave and approach | Kriaa | `rickshaw_idle` |
| [383476](https://freesound.org/s/383476/) | Car interior driving 02 | Daphne_in_Wonderland | `car_run` |
| [383631](https://freesound.org/s/383631/) | bicycle-bell_19 | newagesoup | `bell` |
| [383672](https://freesound.org/s/383672/) | Footsteps Walking on Sandy Concrete | deleted_user_7146007 | `step_hard` |
| [386768](https://freesound.org/s/386768/) | Crows | ken788 | `crow1`, `crow2` |
| [406888](https://freesound.org/s/406888/) | truck throaty real horn honks annoyed angry echo Gaza 2016 | kyles | `horn_truck` |
| [435656](https://freesound.org/s/435656/) | FORD LTL 9000_engine start and idle | YellowJacketStudios | `truck` |
| [453005](https://freesound.org/s/453005/) | Mumbai - Market | Lenguaverde | `bazaar` |
| [522299](https://freesound.org/s/522299/) | Crickets At Night - Raw sound | Defelozedd94 | `crickets` |
| [523374](https://freesound.org/s/523374/) | Open_field_winds_summer_ambience | nickmaysoundmusic | `wind` |
| [540398](https://freesound.org/s/540398/) | Bus Engine Idling | bikesnbassboi | `bus` |
| [558146](https://freesound.org/s/558146/) | Vehicle_Car_Peugeot_Bipper_Door_Open_Close_Mono | Nox_Sound | `door` |
| [560692](https://freesound.org/s/560692/) | Donkey Bray | StarNinjas37 | `donkey` |
| [563346](https://freesound.org/s/563346/) | BEEP BEEP | Anzbot | `horn_rickshaw` |
| [574325](https://freesound.org/s/574325/) | Jerry Honda 125 slow follow & ride off | 3bagbrew | `bike_run` |
| [581240](https://freesound.org/s/581240/) | Single Goat Bleating 2x | Kinoton | `goat` |
| [585731](https://freesound.org/s/585731/) | Ext Mumbai City Traffic Ambience | seventhsamurai | `street` |
| [592388](https://freesound.org/s/592388/) | Car Crash (with Glass) | magnuswaker | `crash_glass` |
| [637883](https://freesound.org/s/637883/) | tractor idle engine motor close1 | kyles | `tractor` |
| [637923](https://freesound.org/s/637923/) | truck real horn honk quick polite warning | kyles | `horn_truck_short` |
| [669487](https://freesound.org/s/669487/) | Rain on roofs | xkeril | `rain` |
| [698345](https://freesound.org/s/698345/) | Street Dog Barking | Globofonia | `dog1`, `dog2`, `dog3` |
| [706495](https://freesound.org/s/706495/) | House Sparrows chirping - large flock | SEF7 | `sparrows` |
| [724080](https://freesound.org/s/724080/) | Motorcycle Startup and Idle | brucehep | `bike_idle` |
| [772236](https://freesound.org/s/772236/) | Old big Toyota car idle | chiliwau | `car_idle` |
| [885371](https://freesound.org/s/885371/) | Car horn | ForBrighterWorld24 | `horn_car` |

**Surfaces:** photographed materials from [Poly Haven](https://polyhaven.com), released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Recoloured, evened out and resized by `scripts/tools/make_scans.py`.

| Material | Author | Used for |
|---|---|---|
| [Factory Brick](https://polyhaven.com/a/factory_brick) | Rob Tuytel | red and plain brick |
| [Brick Wall 09](https://polyhaven.com/a/brick_wall_09) | Rob Tuytel, Matterfield | ochre brick |
| [White Plaster 02](https://polyhaven.com/a/white_plaster_02) | Rob Tuytel | plaster |
| [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall) | Amal Kumar | white plaster |
| [Dirty Concrete](https://polyhaven.com/a/dirty_concrete) | Rob Tuytel | concrete |
| [Concrete Floor 02](https://polyhaven.com/a/concrete_floor_02) | Rob Tuytel | roofs |
| [Double Brick Floor](https://polyhaven.com/a/double_brick_floor) | Dimitrios Savva | paving |
| [Worn Asphalt](https://polyhaven.com/a/worn_asphalt) | Amal Kumar | roads |
| [Dirt Floor](https://polyhaven.com/a/dirt_floor) | eye-candy.xyz | earth |
| [Brown Mud Dry](https://polyhaven.com/a/brown_mud_dry) | Rob Tuytel | fields |
| [Painted Metal Shutter](https://polyhaven.com/a/painted_metal_shutter) | Dario Barresi, Rico Cilliers, Charlotte Baglioni | shutters |
| [Rusty Metal 02](https://polyhaven.com/a/rusty_metal_02) | Rob Tuytel | rusty metal |
| [Worn Corrugated Iron](https://polyhaven.com/a/worn_corrugated_iron) | Jenelle van Heerden, Dimitrios Savva | corrugated iron |
| [Weathered Brown Planks](https://polyhaven.com/a/weathered_brown_planks) | Dimitrios Savva, Rico Cilliers | wood |
| [Rough Linen](https://polyhaven.com/a/rough_linen) | colormass, Rico Cilliers | cloth |

**Clouds:** [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) by Greg Zaal and Jarod Guest, [Kloofendal Overcast (Pure Sky)](https://polyhaven.com/a/kloofendal_overcast_puresky) by Greg Zaal, both Poly Haven, CC0 1.0. Reduced to cloud shapes by `scripts/tools/make_sky.py`.

**People:** body, skin, eyes, brows, lashes and hair are made from the [MakeHuman](https://static.makehumancommunity.org/) system assets by the MakeHuman team, CC0 1.0, with the Blender extension MPFB (only the tool, not part of the game). All faces are invented. Clothes, headwear and shoes are our own.

**Movement of people:** walking, running and sprinting come from the [Open Motion Project by ACCAD / The Ohio State University](https://accad.osu.edu/research/motion-lab/mocap-system-and-data), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Standing, folded arms and gestures while talking use that project and the [100STYLE dataset](https://zenodo.org/records/8127870), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed by us: single steps and moments were cut out, fitted to our skeleton, smoothed and closed into loops. All other movements are our own.

**Typefaces:** Anton, Noto Sans, Noto Sans Arabic, Noto Nastaliq Urdu, SIL Open Font Licence 1.1 (licence texts in `public/fonts`).

**Software in the game:** three.js, MIT licence, © three.js authors.

**Made for this game:** all other 3D models, the other textures, the remaining sound effects and the songs of Sakrand Folk 96. The other photos in the reference pack were studied, not shipped.

The people and events are invented. No Rockstar or GTA assets, names, music or code are used.
