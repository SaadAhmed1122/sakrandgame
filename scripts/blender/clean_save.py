"""Saves a .blend without the folder it was built in: Blender writes the full path, and with it the user name, into every file."""
from pathlib import Path

import bpy
import zstandard

MAGIC = b"\x28\xb5\x2f\xfd"


def without_home(data, home=None):
    """Blank every path below the home folder. The text fields have a fixed size, so the length must stay the same."""
    home = home or str(Path.home()).encode()
    out, at = bytearray(data), data.find(home)
    while at >= 0:
        end = data.index(b"\0", at)
        out[at:end] = b"/" + bytes(end - at - 1)
        at = data.find(home, end)
    assert len(out) == len(data)
    return bytes(out)


def save_blend(path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=False)
    raw = path.read_bytes()
    if raw[:4] == MAGIC:
        raise RuntimeError(f"{path.name} was saved compressed; its paths cannot be cleaned")
    path.write_bytes(zstandard.ZstdCompressor(level=10).compress(without_home(raw)))
