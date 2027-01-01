#!/usr/bin/env bash
# Rebuilds every generated asset from source: map data, textures, Blender models, web packs.
# Needs: Blender 5 (set BLENDER), the reference/ link, .venv (numpy pillow shapely scipy), Chrome for the Urdu and Sindhi signs.
set -euo pipefail
cd "$(dirname "$0")/.."
BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
PY=.venv/bin/python
"$PY" scripts/data/compile_city.py
"$PY" scripts/data/place_home.py
"$PY" scripts/data/place_lane.py
"$PY" scripts/data/real_houses.py
for t in make_textures make_shrine_textures make_truck_art make_leaf_textures make_signs; do "$PY" "scripts/tools/$t.py"; done
for s in ground/build_ground goods/build buildings/build landmarks/build vehicles/build characters/build props/build; do
  f="scripts/blender/$s.py"
  [ -f "$f" ] || { echo "Missing $f" >&2; exit 1; }
  echo "== $f"; "$BLENDER" -b --python-exit-code 1 --python "$f" | grep -vE "INFO|Extracting" || [ "${PIPESTATUS[0]}" -eq 0 ]
done
# Realistic people need MPFB in Blender and a free pack, see docs/ASSET_PIPELINE.md. Without them the finished models in game/assets stay.
if [ -d build/makehuman ]; then
  for family in player man woman shirt; do    # the player first: the others need its measurements
    "$BLENDER" -b --python-exit-code 1 --python scripts/blender/people/build.py -- "$family" | grep -E "PERSON|Error" || [ "${PIPESTATUS[0]}" -eq 0 ]
    "$PY" scripts/blender/people/paint.py "$family"
  done
  "$PY" scripts/blender/people/paint.py sheets
else
  echo "build/makehuman is missing: the realistic people are not rebuilt"
fi
"$PY" scripts/tools/make_young_skin.py
node scripts/tools/make_young.mjs   # the young man of the story, from the finished player and man_a
node scripts/build_assets.mjs
