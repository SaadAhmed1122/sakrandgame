"""Contact sheet: sheet.py <dir> <out.jpg> name name ..."""
import sys
from PIL import Image
d, out, *n = sys.argv[1:]; w, h = 960, 540; c = Image.new("RGB", (w * 2, h * ((len(n) + 1) // 2)))
for i, k in enumerate(n): c.paste(Image.open(f"{d}/{k}.png").convert("RGB").resize((w, h)), ((i % 2) * w, (i // 2) * h))
c.save(f"{d}/{out}", quality=88)
