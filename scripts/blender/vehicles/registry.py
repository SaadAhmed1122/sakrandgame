"""id -> builder, in contract order. The tractor's trolley is its own file."""
import bikes
import cars
import carts
import hatchback
import heavy
import loader
import tractor

BUILDERS = {"motorbike": bikes.motorbike, "rickshaw": bikes.rickshaw, "van": cars.van, "sedan": cars.sedan,
            "truck": heavy.truck, "trolley": tractor.trolley, "tractor_trolley": tractor.tractor, "bus": heavy.bus,
            "police_pickup": cars.police_pickup, "ambulance": cars.ambulance,
            "chingchi": carts.chingchi, "loader": loader.loader, "donkey_cart": carts.donkey_cart,
            "hatchback": hatchback.hatchback}
