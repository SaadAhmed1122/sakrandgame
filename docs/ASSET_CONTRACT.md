# Asset contract (Blender)

Triangle budgets, collision and animation packaging were later tightened for phones: see the note at the end.
## 8. Asset contract (Blender agents F and G, WorldStreamer)

F and G: read `REFERENCE_NOTES.md` first, for shapes and colours. The instance ids and place ids in `game/data/city.json` are authoritative.

**General**
- One `.glb` per file listed below in `game/assets/models/`. Sources go to `assets/blender/<same name>.blend`.
- Metres, transforms applied, no cameras or lights. In Blender z is up and **the front faces -Y**; glTF export (Y up) turns this into +Z in Godot. This covers buildings, vehicles, characters and props.
- Origin: buildings and landmarks at ground level, **centre of the front face**, body extending backwards to +Y. Nothing may cross in front of y = 0 except awnings, signs and steps, up to 1.2 m. Props, trees, vehicles and characters: ground level, centre of footprint.
- Kit assets (shops, houses, props, trees, crops) are drawn with MultiMesh: each is one top-level node named exactly as its id, one joined mesh, no children except collision.
- Collision: a node `<id>-colonly` of a few boxes or convex hulls, at most 60 triangles for kit assets. Never use render meshes. Landmarks may have many `<name>_NN-colonly` nodes. Courtyard volumes that exclude vehicles only are named `<name>_novehicle-colonly`.
- `column 5` of an instance, `variant` (0 to 63), reaches shaders as `INSTANCE_CUSTOM`. For landmarks it is a plain shader parameter.
- Vertex colour attribute `Col` multiplies albedo and holds grime: white where clean, darker near the ground and under ledges. Export it as `COLOR_0`. Without grime, fill it with white.

**Materials.** Use only these names. Godot replaces each one by name, so in Blender set only a fallback base colour, roughness and metallic. Do not embed textures, except where stated.

| Name | UV rule | Treatment in Godot |
|---|---|---|
| `M_Sign` | mesh UV 0..1 over the whole board | cell of `sign_atlas.png` by variant: 8 columns x 24 rows, cell 512 x 128 (4096 x 3072 in all). **Every shop signboard is 3.9 x 0.98 m** |
| `M_Banner` | 0..1 over the banner | `banner_atlas.png`: 1 x 8, cell 2048 x 256 (8:1) |
| `M_Billboard` | 0..1 over the board | `billboard_atlas.png`: 2 x 4, cell 1024 x 512 (2:1) |
| `M_Goods` | 0..1 over a cell | `goods_atlas.png`: 4 x 4, one cell per trade. The upper two thirds are the back wall of a shop (3.3 x 2.2 m), the lower third is its display at the street (3.3 x 1.1 m). The game chooses the cell by the signboard (`src/data/shopGoods.ts`); on `PROP_WallStall` the variant is the trade |
| `M_Shutter`, `M_PaintTint` | metres | palette tint per variant; author near-white |
| `M_Brick`, `M_BrickOchre`, `M_BrickRed`, `M_Plaster`, `M_PlasterWhite`, `M_Concrete`, `M_Roof`, `M_Marble`, `M_Paving`, `M_Asphalt`, `M_Dirt`, `M_Grass` | metres | world textures |
| `M_TileBlueWhite`, `M_TileNavy`, `M_TileRed`, `M_DomePattern`, `M_FloralPanel` | metres | glazed tile and shrine patterns |
| `M_Metal`, `M_MetalRust`, `M_MetalCorrugated`, `M_Wood`, `M_Fabric`, `M_Rubber`, `M_Plastic` | metres | world textures; colour from `Col` |
| `M_Glass`, `M_Dark` | any | glass; near-black for openings and interiors |
| `M_Bark`, `M_Leaf`, `M_LeafPalm`, `M_LeafBanana`, `M_Crop` | bark in metres; leaf cards 0..1 | leaves use alpha scissor and light wind |
| `M_Emissive` | any | lamps and tube lights, off by day; colour from `Col` |
| `M_Lettering` | any | plain modelled letters, colour from `Col` |
| `M_VehPaint` | any | livery colour per vehicle |
| `M_VehTruckArt` | 0..1 per panel | texture `T_Veh_TruckArt.png`, made by G; may be embedded |
| `M_HeadLight`, `M_TailLight`, `M_BeaconRed`, `M_BeaconBlue` | any | switched by gameplay |
| `M_Skin`, `M_Hair`, `M_Cloth`, `M_ClothTrim`, `M_Ajrak` | cloth in metres | `M_Cloth` is tinted per NPC; G makes `T_Char_Ajrak.png` |

"Metres" means 1 UV unit = 1 m. Limit kit assets to 5 material slots.

**Kits by F**

| File | Nodes | Size (w x d x h m) | Max triangles |
|---|---|---|---|
| `kit_shops.glb` | `BLDG_Shop_01`..`BLDG_Shop_12`: 01-04 one storey, 05-08 two storey, 09-10 three storey, 11 low cabin-style shop, 12 open workshop | 4.0 x 7.0 x 3.5 to 11 | 2,500 |
| `kit_houses.glb` | `BLDG_House_01`..`BLDG_House_10`: courtyard wall and gate at the front, flat roof; 01-06 one storey, 07-10 two storey | 9 x 10 x 3.5 to 8 | 2,000 |

Shops stand side by side at 4.0 m pitch, so side walls are flush and plain. There are about 7,600 shops and 18,000 houses, so keep the triangle counts honest. Exactly one `M_Sign` board per shop.

**Landmarks by F**, `<node name>.glb`, root node of the same name. Any node structure and number of materials; at most 60,000 triangles (Dargah 120,000). The footprint must fit the lot (w x d, measured back from the centre front):

| Node | Lot | Node | Lot |
|---|---|---|---|
| `LANDMARK_DargahPirZakri` | 64 x 56 | `LANDMARK_BusTerminal` | 34 x 28 |
| `LANDMARK_SakrandJunction` | 46 x 30 | `LANDMARK_FuelStation` (4 placed) | 34 x 28 |
| `LANDMARK_Tower1853` | 9 x 9 | `LANDMARK_FlourMill` | 66 x 60 |
| `LANDMARK_SugarMill` | 210 x 150 | `LANDMARK_FruitMarket` | 46 x 32 |
| `LANDMARK_University` | 130 x 90 | `LANDMARK_SabziMandi` | 30 x 22 |
| `LANDMARK_CivilHospital` | 60 x 40 | `LANDMARK_BrickKiln` | 60 x 50 |
| `LANDMARK_Mosque` (3 placed) | 28 x 26 | `LANDMARK_PoliceStation` | 26 x 22 |
| `LANDMARK_TownCommitteeGate` | 10 x 5 | `LANDMARK_Garage` | 22 x 18 |
| `LANDMARK_MallahHouse` | 16 x 14 | `LANDMARK_FamilyHouse` | 8 x 17 |
| `LANDMARK_LaneNorth` | 42.5 x 8 | `LANDMARK_LaneSouth` | 63 x 7 |
| `LANDMARK_LaneCorner` | 14 x 9 | | |
| `LANDMARK_AlSafe` | 22 x 18 | `LANDMARK_GridStation` | 40 x 34 |
| `LANDMARK_WhiteRose` | 26 x 24 | `LANDMARK_CricketGround` | 76 x 76 |

Chimneys carry empties `FX_Smoke_01`, `FX_Smoke_02` at the top (SugarMill, BrickKiln, FlourMill). Lamps carry empties `FX_Light_NN`. English lettering is modelled as mesh with `M_Lettering`. Do not model Urdu or Sindhi text: provide a 4:1 `M_Sign` quad named `<name>_Sign_NN` and the orchestrator assigns the atlas cell.

**Props by G**, `kit_props.glb`, at most 1,500 triangles each

- Placed by `city.json`: `PROP_Billboard` (board 6 x 3 m, base at 4 m), `PROP_BrickPile`, `PROP_Charpoy`, `PROP_CrateStack`, `PROP_DrinkCrates`, `PROP_FruitStall`, `PROP_Handcart`, `PROP_ParkedBikes` (a row of 3), `PROP_SackPile`, `PROP_StreetBanner` (8 x 1 m, bottom at 5 m, with end poles), `PROP_StreetLight` (lamp at 7 m on a 1.8 m arm towards -Y, empty `FX_Light_01`), `PROP_UtilityPole` (at most 250 triangles), `PROP_LatticePylon` (9.4 m, for the divider of Main Road, at most 350), `PROP_WaterDrums`.
- Used by missions and landmarks: `PROP_RoadSign_Blue`, `PROP_CamelCart`, `PROP_MilkCans`, `PROP_Guardrail` (4 m module), `PROP_Barrier`, `PROP_TrafficCone`, `PROP_CaneStack`, `PROP_PlasticChair`, `PROP_Table`, `PROP_ClothStall`, `PROP_AjrakBundle`, `PROP_Parcel`, `PROP_CricketWicket`, `PROP_CanalBridge` (deck 8 x 14 m, travel along Y), `PROP_StringLights` (8 m).
- `PROP_UtilityPole` and `PROP_LatticePylon` have their insulators at x = -0.9, 0, 0.9 and z = 7.6. Placement turns the cross-arm perpendicular to the line. `wires` in `city.json` lists pole chains, between which WorldStreamer hangs sagging wires.

**Vegetation by G**, `kit_flora.glb`: `TREE_Acacia`, `TREE_Neem`, `TREE_Palm` (at most 1,200 triangles); `TREE_Banana`, `FLORA_Shrub`, `FLORA_DryGrass` (400); `CROP_Sugarcane`, `CROP_Cotton`, `CROP_Wheat` (120, a 2 x 2 m clump).

**Vehicles by G**, `VEH_<id>.glb`

- Nodes: root `VEH_<id>` > `Body` (mesh), wheels (separate meshes, **pivot at hub centre**, axle along X), `Glass`, `Lights_Front` (`M_HeadLight`), `Lights_Rear` (`M_TailLight`), empties `Seat_Driver`, `Seat_Passenger`, `Door_Driver` (where the player stands to enter), `Cam_Hood`, `Exhaust`.
- Four-wheelers: `Wheel_FL FR RL RR`. Motorbike: `Wheel_F Wheel_R` plus `Handlebar`. Rickshaw: `Wheel_F Wheel_RL Wheel_RR` plus `Handlebar`. Truck and bus add `Wheel_ML Wheel_MR`. L is the driver's left: the vehicle faces -Y in Blender, so **left is +X**.
- Collision: `Body_NN-colonly`, 1 to 3 convex hulls, at least 0.25 m above the ground.
- Driver sits on the right.
- The tractor trolley is two files: `VEH_tractor_trolley.glb` (tractor, empty `Hitch` at the rear) and `VEH_trolley.glb` (`Wheel_TL Wheel_TR`, empty `Hitch` at the drawbar eye, separate mesh `Load_Cane`).
- Chingchi: wheels and `Handlebar` like the rickshaw, more seats in `Seat_Passenger2`, `Seat_PassengerBack` and `Seat_PassengerBack2` (`Back` faces backwards). Donkey cart: `Wheel_RL Wheel_RR` and `Leg_FL FR RL RR` with the pivot at the shoulder or hip. `Load_Cargo` is goods that can be missing. Parts of the same shape must share one mesh: they become one draw call.
- The police pickup and ambulance have a mesh `Lightbar` using the two beacon materials.

| id | L x W x H m | Max triangles |
|---|---|---|
| motorbike | 2.0 x 0.75 x 1.1 | 8,000 |
| rickshaw | 2.7 x 1.3 x 1.8 | 10,000 |
| van | 3.3 x 1.45 x 1.9 | 10,000 |
| sedan | 4.6 x 1.75 x 1.45 | 14,000 |
| truck | 8.5 x 2.5 x 3.8 | 18,000 |
| tractor_trolley | tractor 3.6 x 1.9 x 2.4; trolley 5.5 x 2.3 x 3.2 loaded | 14,000 together |
| bus | 11 x 2.5 x 3.3 | 14,000 |
| police_pickup | 5.2 x 1.85 x 1.9 | 14,000 |
| ambulance | 4.8 x 1.9 x 2.3 | 12,000 |
| chingchi | 2.95 x 1.3 x 2.02 | 4,800 |
| loader | 3.3 x 1.65 x 1.87 | 5,000 |
| donkey_cart | 3.7 x 1.25 x 1.47 | 3,200 |
| hatchback | 3.3 x 1.40 x 1.42 | 4,500 |

**Characters by G**, `CHAR_<id>.glb` for every `Contracts.CHARACTER_IDS`

- Nodes: `Armature` (a `Skeleton3D` in Godot) > one skinned mesh `Body` with `Body_LOD0` (phones) and `Body_LOD1` (far). At most 11,000, 4,600 and 800 triangles; the main character 18,000, 9,000 and 1,500 (D70, D72). 1.5 to 1.8 m tall. All faces are invented.
- Bones: `Hips Spine Chest Neck Head`, then `Shoulder_L UpperArm_L LowerArm_L Hand_L UpperLeg_L LowerLeg_L Foot_L` and the `_R` mirrors. Use underscores exactly as written.
- Every file has the same rig and every clip in `Contracts.ANIMATIONS`, in place, 30 fps. Cycles: idle 8 s, walk 1.0 s (1.4 m/s), run 0.78 s (3.6 m/s), sprint 0.53 s (6 m/s). `walk_w`, `idle_w` and `idle_folded` are variants that only `src/render/peopleRenderer.ts` chooses. First and last frames match in loops. `jump`, `knockdown` and `get_up` do not loop; loop flags are set in code.
- `sit`, `sit_talk`, `drive`, `ride`: author with the hips at z = 0; the model is parented to the seat empty.

**Checks:** each Blender script ends by asserting names, sizes, triangle counts and material names. The orchestrator re-checks everything after import.


## Phone budgets (override the numbers above)
- LOD0: shops 1,200; houses 1,180 (LOD1 110); Dargah 32,000; mill and university 24,000; other landmarks 14,000; vehicles 2,500 to 6,500; characters 4,200 (player 18,000, on low `Body_LOD0` with 9,000, simple model 1,500, D70; others simple model 700, far crowd model 260); props 700; trees 450; crops 40.
- Every kit asset, landmark and vehicle has `<id>_LOD1`; characters have `Body_LOD1`.
- No `-colonly` meshes. Colliders are boxes in `scripts/blender/*/colliders.json`: `[cx, cy, half_w, half_d, height, vehicles_only]`.
- Clips live once in `CHAR_anims.glb`.
- `scripts/build_assets.mjs` folds materials into one texture array and compresses the result into `public/`.
