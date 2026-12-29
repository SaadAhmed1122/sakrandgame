"""Single entry point: build kit_shops, kit_houses and the landmarks, check them, optionally render previews.

Blender -b --python scripts/blender/buildings/build.py -- [shops] [houses] [landmarks] [LANDMARK_Name ...] [--preview]
With no names everything is built. --preview renders the built items; --only-preview skips the build.
"""
import importlib
import sys
import time
import traceback
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))


def landmarks():
    out = {}
    for m in ("landmarks_town", "landmarks_homes", "landmarks_trade", "landmarks_market", "landmarks_works", "landmarks_grid",
              "landmarks_civic"):
        out.update(importlib.import_module(m).LANDMARKS)
    return out


def main():
    import export
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    want = [a for a in args if not a.startswith("--")] or ["shops", "houses", "landmarks"]
    make = "--only-preview" not in args
    L = landmarks()
    unknown = [w for w in want if w not in L and w not in ("shops", "houses", "landmarks")]
    assert not unknown, f"unknown names: {unknown}"
    done, failed, t0 = [], [], time.time()
    if "shops" in want:
        from shops import SHOPS
        if make:
            export.build_kit("kit_shops", SHOPS, 4.0, 7.0, (3.4, 11.01), (1200, 90))
        done.append("kit_shops")
    if "houses" in want:
        from houses import HOUSES
        if make:
            export.build_kit("kit_houses", HOUSES, 9.0, 10.0, (3.15, 9.0), (1180, 110))
        done.append("kit_houses")
    for name, (fn, lot, *limits) in L.items():   # limits: optional (LOD0, LOD1) triangle caps
        if "landmarks" in want or name in want:
            try:
                if make:
                    export.build_landmark(name, fn, lot, *limits)
                done.append(name)
            except AssertionError as e:   # report every landmark, then fail below
                failed.append(str(e))
    assert not failed, "\n".join(failed)
    print(f"BUILD OK: {', '.join(done)} in {time.time() - t0:.0f} s")
    if "--preview" in args or not make:
        import preview
        preview.run(done)


try:
    main()
except Exception:
    traceback.print_exc()
    sys.stdout.flush()
    sys.exit(1)
