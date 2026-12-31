"""Layout of T_Veh_TruckArt.png, shared by make_truck_art.py and the vehicle builders.
Logical units on a 2048 x 2048 sheet, origin top left: (x, y, width, height).
The shipped picture is 1024 x 1024, so one logical unit is half a pixel."""
SIZE = 2048
CELLS = {
    "peacock": (0, 0, 512, 512),
    "partridge": (512, 0, 512, 512),
    "landscape": (1024, 0, 512, 512),
    "bouquet": (1536, 0, 512, 512),
    "crown": (0, 512, 1024, 512),
    "tailgate": (1024, 512, 1024, 512),
    "border_geo": (0, 1024, 1024, 128),
    "border_floral": (0, 1152, 1024, 128),
    "border_mirror": (0, 1280, 1024, 128),
    "border_scallop": (0, 1408, 1024, 128),
    "door": (1024, 1024, 512, 512),
    "mirrorwork": (1536, 1024, 512, 512),
    "eyes": (0, 1536, 512, 256),
    "police": (0, 1792, 512, 128),
    "ambulance": (0, 1920, 512, 128),
    "mudflap": (512, 1536, 256, 512),
    "rosette": (768, 1536, 256, 256),
    "crescent": (768, 1792, 256, 256),
    "bus_band": (1024, 1536, 1024, 256),
    "bumper": (1024, 1792, 512, 256),
}
PLATES = {"motorbike": "NWB 2093", "rickshaw": "SRK 505", "van": "SKC 772", "sedan": "SKD 418",
          "truck": "TKS 786", "tractor_trolley": "SKT 164", "bus": "BSK 340", "police_pickup": "SPX 115"}
for _i, _k in enumerate(PLATES):
    CELLS["plate_" + _k] = (1536 + 256 * (_i % 2), 1792 + 64 * (_i // 2), 256, 64)
for _k, _same in (("ambulance", "van"), ("hatchback", "sedan")):
    PLATES[_k], CELLS["plate_" + _k] = PLATES[_same], CELLS["plate_" + _same]
INSET = 2.0     # units kept clear of the neighbour cell


def uv(cell, s, t):
    """s right, t up, both 0..1 inside the cell."""
    x, y, w, h = CELLS[cell]
    return ((x + INSET + s * (w - 2 * INSET)) / SIZE,
            1.0 - (y + h - INSET - t * (h - 2 * INSET)) / SIZE)


READABLE = ("police", "ambulance", "crescent", "bumper")     # must never appear mirrored


def unmirror(face_uv):
    """Turn a face of a readable cell round after its geometry was mirrored."""
    cu = sum(q[0] for q in face_uv) / len(face_uv) * SIZE
    cv = (1 - sum(q[1] for q in face_uv) / len(face_uv)) * SIZE
    for n in READABLE:
        x, y, w, h = CELLS[n]
        if x <= cu <= x + w and y <= cv <= y + h:
            return [((2 * x + w) / SIZE - q[0], q[1]) for q in face_uv]
    return face_uv
