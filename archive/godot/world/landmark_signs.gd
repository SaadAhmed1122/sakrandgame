class_name LandmarkSigns
extends RefCounted
## Atlas cells for the 4:1 sign quads on landmarks (order of scripts/tools/make_signs.py).

const CELLS := {
	"LANDMARK_AlSafe": [9], "LANDMARK_WhiteRose": [8, 35], "LANDMARK_Garage": [28, 38, 29],
	"LANDMARK_FruitMarket": [54, 15], "LANDMARK_SabziMandi": [57, 60], "LANDMARK_BusTerminal": [63, 35],
	"LANDMARK_FuelStation": [48, 61], "LANDMARK_FlourMill": [41], "LANDMARK_MallahHouse": [15],
}


static func cell_for(landmark: String, index: int, serial: int) -> int:
	var list: Array = CELLS.get(landmark, [])
	if list.is_empty():
		return (serial * 7 + index * 3) % 64
	return list[index % list.size()]
