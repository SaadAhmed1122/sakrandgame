# Sakrand City: game design

**Pitch.** You come home to Sakrand with one bag and a cousin's old motorbike. Earn a living, help the town through a hard season, and lead its festival. Open-world exploration and driving on the real street layout. No guns, no gore.

**Audience and platform.** Teen and up. Windows, Linux and macOS desktop. English, Urdu and Sindhi UI.

**30-second loop.** Spot a marker or fare, take a vehicle, thread through bazaar traffic, arrive with cargo and vehicle intact, get paid with a tip for speed and care, then spend it or take the next job.

## Controls

| Action | Keyboard and mouse | Gamepad |
|---|---|---|
| Move / steer | WASD or arrows | Left stick |
| Look | Mouse | Right stick |
| Accelerate, brake or reverse | W, S | RT, LT |
| Sprint / walk toggle | Shift / Caps Lock | L3 / none |
| Jump, handbrake | Space | A |
| Crouch | C | R3 |
| Interact, talk, advance dialogue | E | X |
| Enter or exit vehicle | F | Y |
| Horn | H | L3 |
| Headlights | L | D-pad left |
| Camera mode | V | LB |
| Next radio station | R | D-pad right |
| Map / phone | M / Tab | View / D-pad up |
| Photo mode | P | D-pad down |
| Pause | Esc | Menu |
| Quick save | F5 | none |

## Core systems

**On foot.** Walk 1.4, jog 3.6, sprint 6 m/s. Stamina lasts 12 s of sprint and refills in 8 s. Food falls from full to empty in 40 real minutes; when empty, stamina is halved, but it never kills. A hard hit knocks the player down for 2 s and costs health. At zero health the player wakes at the Civil Hospital, Rs 500 poorer.

**Driving.** Damage lowers top speed, then smoke, then the engine stops. No explosions. Repair at the garage, refuel at stations.

| Vehicle | Top km/h | Character |
|---|---|---|
| Motorbike | 95 | nimble, falls over in crashes |
| Rickshaw | 50 | narrow, tippy, carries 3 |
| Van | 100 | light, carries cargo |
| Sedan | 150 | fastest on the highway |
| Truck | 85 | heavy, long braking |
| Tractor and trolley | 38 | articulated, cargo can shed |
| Bus | 95 | long, passengers dislike hard braking |
| Police pickup | 145 | cannot be bought |
| Ambulance | 130 | siren makes traffic yield |

**Wanted level.** `heat` runs from 0 to 100.

| Crime | Heat |
|---|---|
| Hit a vehicle hard | 6 |
| Knock down a pedestrian | 18 |
| Take a vehicle that is not yours | 20 |
| Hit a police vehicle | 25 |
| Over 40 km/h in the bazaar near police | 4 |

| Stars | Heat | Response |
|---|---|---|
| 1 | 15 | One pickup asks you to stop |
| 2 | 35 | Two pickups chase |
| 3 | 55 | Three pickups, they try to box you in |
| 4 | 75 | Four, plus a roadblock on a main road |
| 5 | 92 | Five and two roadblocks |

Out of police sight (120 m or no line of sight), heat drains 4 per second after 6 s. If a pickup stays within 6 m while you move slower than 5 km/h for 3 s, you are stopped. You then pay the official fine (Rs 300 x stars), or at 1 or 2 stars you may offer a bribe (Rs 150 x stars, 60% chance; failure adds a star). If you cannot pay, you lose half your cash and one hour. Paying the fine always works and counts towards the Honest Citizen achievement, so honesty is the reliable choice. You respawn at the police station.

**Difficulty.** Easy, Normal and Hard scale mission time by 1.35, 1.0, 0.85; vehicle damage by 0.6, 1.0, 1.3; heat by 0.7, 1.0, 1.25.

**Day and night.** One game day is 48 real minutes. Shops open 08:00 to 21:00; the night bazaar runs 18:00 to 23:00. Pedestrian density follows the hour, peaking at 10:00 and 19:00. Weather is mostly clear or hazy, sometimes a dust storm, rarely rain. The call to prayer is a soft, distant synthesised tone that does not imitate the words.

## Economy (PKR, Rs)

Start with Rs 1,000.

| Income | Rs | Cost | Rs |
|---|---|---|---|
| Rickshaw fare | 60 + 45 per km + tip up to 50 | Tea / biryani / juice | 50 / 250 / 120 |
| Courier drop | 120 + 40 per km | Full tank | up to 1,500 |
| Cane load | 900 | Full repair | 400 to 4,000 by vehicle |
| Street race | 1,500 / 700 / 300 | Outfits | 800 to 3,500 |
| Fish | 80 to 600 | Truck-art livery | 2,500 to 12,000 |
| Cricket | 25 per run | Motorbike / rickshaw / van | 45,000 / 90,000 / 220,000 |
| Shop income per day | 2,000 | Khanzada Market shop / house | 60,000 / 150,000 |

A full tank lasts about 25 minutes of driving. Fuel is a ratio in play, not litres.

## Story missions

Every objective is one of the 14 types in `Contracts.OBJECTIVE_TYPES`. Place names are ids from ARCHITECTURE.md section 9. `t` is seconds on Normal and is a starting value to tune in play. A checkpoint is stored after each objective. Common failure: the mission vehicle or its cargo is destroyed, or the player abandons it for 60 s. Missions unlock in order; finishing a chapter opens the next.

### 1. Arrival
| id | Title, giver | Objectives | Extra failure | Rs |
|---|---|---|---|---|
| `c1_m1` | Home by Bus, Cousin Bilawal | talk Bilawal at `safehouse`, where the game starts; enter_vehicle van; drive_to `madina_center`; goto `safehouse`; talk Amma | none | 200 |
| `c1_m2` | The Old Motorbike, Bilawal | enter_vehicle motorbike; checkpoints on Station Road (6); drive_to `garage`; talk Ustad Rafiq | none | 300 |
| `c1_m3` | Know Your Town, Amma | goto `abrar_market`; collect groceries (4); photo `station`; goto `safehouse` | none | 400 |

### 2. Bazaar Life
| id | Title, giver | Objectives | Extra failure | Rs |
|---|---|---|---|---|
| `c2_m1` | Harmain Deliveries, shopkeeper Aslam | talk at `harmain`; enter_vehicle motorbike; deliver `shahi_bazaar`, `bughio_market`, `sarafa_bazaar`, t 240 | time | 800 |
| `c2_m2` | Books Before the Bell, clerk Hina | collect parcels (3) at `bilal_books`; drive_to `university`, t 200; talk librarian | time | 900 |
| `c2_m3` | Mandi Morning, Chacha Ghulam | goto `sabzi_mandi`; collect crates (6), t 120; enter_vehicle van; deliver `white_rose` | cargo 0 | 1,000 |
| `c2_m4` | Rickshaw Rozi, driver Nazeer | enter_vehicle rickshaw; escort passengers x3 between `khanzada_market`, `sarafa_bazaar`, `station` | comfort 0 | 1,100 |
| `c2_m5` | Peace at Cinema Chowk, vendor Rashida | talk Rashida; talk rival vendor; collect pitch markers (3); talk both to agree | none | 1,200 |

### 3. Sugar Season
| id | Title, giver | Objectives | Extra failure | Rs |
|---|---|---|---|---|
| `c3_m1` | First Load, farmer Allah Dino | goto `cotton_field`; enter_vehicle tractor_trolley; drive_to `sugar_mill` | load under 40% | 1,800 |
| `c3_m2` | The Queue, mill clerk | talk at `sugar_mill`; minigame `queue` | score under 6 | 1,500 |
| `c3_m3` | Highway Run, Ustad Rafiq | enter_vehicle truck at `fuel_south`; checkpoints along the N-5 (8); deliver `nawabshah_mor`, t 420 | time | 2,500 |
| `c3_m4` | Bypass Against the Clock, dispatcher | enter_vehicle van at `cng_five_star`; checkpoints on the bypass (10), t 210 | time | 2,200 |

### 4. Heritage
| id | Title, giver | Objectives | Extra failure | Rs |
|---|---|---|---|---|
| `c4_m1` | Visitors at the Dargah, guide Sikandar | enter_vehicle van; escort visitors from `bus_stop` to `dargah`; follow Sikandar on foot; photo `dargah` | none | 1,800 |
| `c4_m2` | Three Landmarks, Sikandar | photo `station`, `tower`, `dargah`, t 600 | time | 2,000 |
| `c4_m3` | The Station Sign, retired stationmaster | talk at `station`; collect old letters (5); deliver paint from `zulfiquare` to `station`; minigame `sign_paint` | none | 2,500 |

### 5. University and Hospital
| id | Title, giver | Objectives | Extra failure | Rs |
|---|---|---|---|---|
| `c5_m1` | Exam Day, student Sana | enter_vehicle van; escort students x2 to `university`, t 260 | time | 2,000 |
| `c5_m2` | Clear the Road, Dr Farzana | enter_vehicle ambulance at `hospital`; drive_to `village`; talk family; escort patient to `hospital`, t 300 | time, comfort 0 | 3,000 |
| `c5_m3` | Seeds of Change, researcher Imran | collect sample boxes (3) at `university`; deliver `cotton_field`; talk farmers; photo `cotton_field` | cargo 0 | 2,400 |

### 6. City in Trouble
| id | Title, giver | Objectives | Extra failure | Rs |
|---|---|---|---|---|
| `c6_m1` | Dust and Dark, lineman Yousuf | survive a dust storm for 60 s; drive_to `grid`; minigame `breakers`; wait 5 s, then power returns | none | 3,000 |
| `c6_m2` | Water in the Lanes, Amma | enter_vehicle tractor_trolley; escort neighbours x3 from `district:azeem` to `town_committee`, t 420 | time | 3,500 |
| `c6_m3` | Gridlock at Nawabshah Mor, Inspector Shah | goto `nawabshah_mor`; minigame `traffic` | score under 12 | 3,000 |
| `c6_m4` | A Clear Road, Inspector Shah | talk vendors (3) near `cinema_chowk`; deliver carts to `khanzada_market` and `sabzi_mandi`, so nobody loses a pitch; lose_wanted after a mistaken report | stopped by police | 4,000 |

### 7. Finale: Sakrand Festival
| id | Title, giver | Objectives | Extra failure | Rs |
|---|---|---|---|---|
| `c7_m1` | Paint the Truck, Ustad Rafiq | collect paint tins (4); drive_to `garage`; minigame `truck_art` | none | 3,000 |
| `c7_m2` | Night Market, Rashida | deliver stalls to `shahi_bazaar`, `sarafa_bazaar`, `abrar_market`, `khanzada_market`, t 420; wait until 19:00 | time | 4,000 |
| `c7_m3` | The Parade, the whole town | enter_vehicle truck; checkpoints down Main Road at 8 to 30 km/h; goto `cricket`; wait for the fireworks | crowd safety 0 | 10,000 |

`c7_m3` leads to VICTORY, credits, then free roam. That makes 25 missions.

## Objective parameters

| Type | Parameters | Completes when |
|---|---|---|
| goto | place, radius | the player is inside on foot |
| enter_vehicle | vehicle, place | the player drives the marked vehicle |
| drive_to | place, radius, time | the mission vehicle stops inside |
| deliver | places[], cargo, time | each drop is reached |
| follow | actor, path places[], max_distance | the actor arrives |
| collect | item, place, count, spread, time | all are picked up |
| checkpoints | route places[] or points, count, time, min and max km/h | the last gate is passed |
| escort | actor, from[], to, count, time, comfort | passengers are dropped off |
| wait | seconds, or until hour | time is up |
| talk | actor, place, lines[] | dialogue ends |
| photo | place(s), max distance, time | each subject is framed in photo mode |
| lose_wanted | stars | stars reach 0 |
| survive | seconds, weather | time is up |
| minigame | kind, params, pass score | `request_minigame_result` succeeds |

Minigame kinds: `queue`, `sign_paint`, `breakers`, `traffic`, `truck_art`, `fishing`, `cricket`. Gameplay opens one with `Events.minigame_opened`; UI presents it and reports a score.

## Side activities

- **Rickshaw fares** and **courier drops**: endless, generated from places.
- **Races**: highway sprint, bypass, Station Road circuit. Bronze, silver and gold times.
- **Stunt jumps**: 6 dirt ramps at field edges.
- **Collectibles**: 25 ajrak bundles, 12 photo spots.
- **Fishing** at `canal_bridge`, **cricket** at `cricket`.
- **Garage**: repair, paint, truck-art liveries.
- **Property**: Khanzada Market shop, house in Hussainabad. The family home, Faqeer Mohammad House on the map, is the first safehouse and save point.

**Achievements (15).** Welcome Home, Bazaar Regular, Cane King, Heritage Keeper, Lifeline, Power Restored, Festival Lead, 50 Fares, Clean Driver (3 missions without a crash), All Ajraks, Shutterbug, Century (100 runs), Big Catch, Shop Owner, Honest Citizen (pay 5 fines).

**Tone.** Warm and respectful. Disputes end in agreement. Shrines and mosques are places to visit, never a playground. All characters are fictional.
