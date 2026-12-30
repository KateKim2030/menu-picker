# Draws the app icon: an oat-coloured bowl of rice with a fried egg and a green leaf, no outlines, on tomato red.
# Usage: python tools/make_icons.py <app dir>
import sys
from PIL import Image, ImageDraw
RED, SHADE, BOWL, RIM, RICE, EGG, GOLD, GREEN = "#c94d38", "#b03a26", "#ece2d2", "#d9c9ae", "#fbf5e9", "#ffffff", "#f0b23e", "#7fa35c"
def icon(size):
    S = 4 * size
    im = Image.new("RGB", (S, S), RED)
    d = ImageDraw.Draw(im)
    u = S / 100
    box = lambda x0, y0, x1, y1: [x0 * u, y0 * u, x1 * u, y1 * u]
    d.ellipse(box(24, 76, 76, 84), fill=SHADE)                        # shadow under the bowl
    d.ellipse(box(60, 22, 80, 46), fill=GREEN)                        # leaf behind
    d.pieslice(box(24, 22, 76, 78), 180, 360, fill=RICE)              # rice mound
    d.ellipse(box(33, 26, 61, 46), fill=EGG)                          # egg white
    d.ellipse(box(41, 30, 54, 42), fill=GOLD)                         # yolk
    d.pieslice(box(20, 18, 80, 82), 0, 180, fill=BOWL)                # bowl
    d.rounded_rectangle(box(17, 46, 83, 53), radius=3.5 * u, fill=RIM)  # rim
    return im.resize((size, size), Image.LANCZOS)
out = sys.argv[1]
for name, s in [("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180)]:
    icon(s).save(f"{out}/{name}")
