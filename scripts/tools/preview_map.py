"""Draw city.json to PNG: whole map and town centre."""
import json, math, sys
from pathlib import Path
from PIL import Image, ImageDraw
R = Path(__file__).resolve().parents[2]; d = json.loads((R/"game/data/city.json").read_text())
def draw(x0, y0, x1, y1, W, out):
    s = W/(x1-x0); H = int((y1-y0)*s); im = Image.new("RGB", (W, H), "#d9c7a0"); g = ImageDraw.Draw(im)
    P = lambda p: ((p[0]-x0)*s, H-(p[1]-y0)*s)
    C = dict(sugarcane="#7fae5a", cotton="#a8c47c", wheat="#e0c865", banana="#5d9a4c", forest="#3f7a45")
    for f in d["fields"]: g.polygon([P(p) for p in f["poly"]], fill=C.get(f["crop"], "#9b9"))
    for c in d["canals"]: g.line([P(p) for p in c["pts"]], fill="#4a90b8", width=max(2, int(c["width"]*s)))
    for r in d["rails"]: g.line([P(p) for p in r["pts"]], fill="#333", width=2)
    for r in d["roads"]: g.line([P(p) for p in r["pts"]], fill={"trunk":"#c33","primary":"#e80","secondary":"#fc0","tertiary":"#fff"}.get(r["cls"], "#eee"), width=max(1, int(r["width"]*s)))
    for k, v in d["instances"].items():
        w, dep, col = (4,7,"#b04a3a") if "Shop" in k else (9,10,"#8a6d4b") if "House" in k else (0,0,"")
        if not w: continue
        for x,y,rot,*_ in v:
            if not(x0<x<x1 and y0<y<y1): continue
            a=math.radians(rot); c_,s_=math.cos(a),math.sin(a)
            g.polygon([P((x+u*c_-t*s_, y+u*s_+t*c_)) for u,t in((-w/2,0),(w/2,0),(w/2,dep),(-w/2,dep))], fill=col)
    for p in d["places"]:
        q=P((p["x"],p["y"])); g.ellipse([q[0]-4,q[1]-4,q[0]+4,q[1]+4], fill="#00f"); g.text((q[0]+5,q[1]-5), p["id"], fill="#006")
    im.save(out)
o=sys.argv[1]; draw(*d["bounds"], 1300, o+"/map_full.png"); draw(-700,-400,700,900,1400,o+"/map_town.png")
