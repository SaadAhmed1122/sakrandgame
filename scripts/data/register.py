"""Reads shops.txt: the real shops, offices, banks and schools. Shared by the city compiler and the sign maker, so both agree on the sign cells."""
from pathlib import Path

FILE = Path(__file__).with_name("shops.txt")
FIRST_CELL = 64  # the cells before belong to make_signs.S
OWN_BOARD = ("LANDMARK_Mosque", "LANDMARK_GreenMosque", "LANDMARK_FuelStation")  # these models bring their own lettering


def load() -> list[dict]:
    out, cell = [], FIRST_CELL
    for line in FILE.read_text(encoding="utf8").splitlines():
        if not line.strip() or line.startswith("#"): continue
        pid, kind, lat, lon, sign, asset, en, ur, sd = line.split("|")
        e = dict(id=pid, kind=kind, lat=float(lat), lon=float(lon), asset="" if asset == "-" else asset, name=en, name_ur=ur, name_sd=sd, new=False)
        if sign != "-": e["sign"] = int(sign)
        elif e["asset"] in OWN_BOARD: e["sign"] = 0
        else: e["sign"], e["new"], cell = cell, True, cell + 1
        out.append(e)
    ids = [e["id"] for e in out]
    assert len(set(ids)) == len(ids), "shops.txt has an id twice"
    return out
