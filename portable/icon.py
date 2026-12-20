# Draw the launcher icon. It is original artwork, not the Humanoit logo.
import sys
from PIL import Image, ImageDraw
S = 1024
im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
d.rounded_rectangle((40, 40, S - 40, S - 40), 210, fill=(37, 34, 32, 255), outline=(204, 120, 92, 255), width=26)
c = (231, 150, 116, 255)
d.ellipse((412, 190, 612, 390), fill=c)
def limb(a, b, w=96):
    d.line((a, b), fill=c, width=w)
    for x, y in (a, b): d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=c)
limb((512, 480), (512, 600), 150); limb((512, 470), (262, 400)); limb((512, 470), (762, 400))
limb((490, 600), (362, 806)); limb((534, 600), (662, 806))
im.save(sys.argv[1], sizes=[(n, n) for n in (16, 20, 24, 32, 40, 48, 64, 128, 256)])
