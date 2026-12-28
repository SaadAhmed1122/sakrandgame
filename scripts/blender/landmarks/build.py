"""Build every landmark of agent F2 (GLB, .blend, colliders.json) and render its previews.

Blender -b --python scripts/blender/landmarks/build.py -- [names...] [--no-preview] [--views tag,tag]
names: dargah station tower mill university hospital mosque (default: all)
"""
import importlib
import json
import os
import sys
import time
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
MODULES = ("dargah", "station", "tower", "mill", "university", "hospital", "mosque")


def main(argv):
    tags = None
    if "--views" in argv:
        i = argv.index("--views")
        tags = argv[i + 1].split(",")
        argv = argv[:i] + argv[i + 2:]
    names = [a for a in argv if not a.startswith("--")] or list(MODULES)
    assert set(names) <= set(MODULES), f"unknown landmark in {names}"
    for n in names:
        t, mod = time.time(), importlib.import_module(n)
        stats = mod.build()
        assert stats["name"] == mod.NAME and (os.environ.get("DRAFT") or stats["tris"] <= mod.MAX[0]) and stats["lod1"] <= mod.MAX[1]
        print("LANDMARK", json.dumps(stats), f"{time.time() - t:.0f}s", flush=True)
        if "--no-preview" not in argv:
            import preview
            preview.stage()
            preview.shoot(mod.NAME, [v[:5] for v in mod.VIEWS if not tags or v[0] in tags])


if __name__ == "__main__":
    try:
        main(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    except Exception:
        traceback.print_exc()
        sys.exit(1)
