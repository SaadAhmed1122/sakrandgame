"""Single entry point.
  blender -b --python-exit-code 1 -P scripts/blender/vehicles/build.py -- [--only id,id] [--no-preview]
          [--no-check] [--views front,rear,side] [--out DIR]
Writes assets/blender/VEH_*.blend, game/assets/models/VEH_*.glb, screenshots/assets/VEH_*.png and
vehicles.json. Every .glb is re-imported and checked against the contract."""
import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True


def write_json(records, order):
    """Asset space is glTF: x left, y up, z forward, metres."""
    path = os.path.join(HERE, "vehicles.json")
    data = {}
    if os.path.exists(path):
        with open(path) as f:
            data = json.load(f)
    data.update(records)
    with open(path, "w") as f:
        json.dump({k: data[k] for k in order if k in data}, f, indent=1)
        f.write("\n")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--only", default="")
    p.add_argument("--no-preview", action="store_true")
    p.add_argument("--no-check", action="store_true")
    p.add_argument("--views", default="front,rear,side")
    p.add_argument("--out", default="")
    a = p.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    import checks
    import preview
    from registry import BUILDERS
    ids = [i for i in a.only.split(",") if i] or list(BUILDERS)
    built, rows, records = {}, [], {}
    for vid in ids:
        v = BUILDERS[vid]()
        built[vid] = (v, v.write())
        print(f"BUILT {vid}: " + ", ".join(f"{n}={acc.tris()}" for n, (acc, _) in v.parts.items()))
    for vid, (v, path) in built.items():
        r, records[vid] = checks.check(vid, v, path, strict=not a.no_check)
        rows += r
    write_json(records, list(BUILDERS))
    print("\n".join(rows))
    if not a.no_preview:
        for vid, (_, path) in built.items():
            preview.render(vid, path, a.views.split(","), out=a.out or None)
            preview.render(vid, path, ["front"], out=a.out or None, lod=1)
    print("CHECKS NOT ENFORCED" if a.no_check else "ALL VEHICLE CHECKS PASSED")


main()
