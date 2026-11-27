#!/usr/bin/env python3
"""Build contact-sheet.jpg from screenshots/ (cover on top, the other three
beneath) — the same layout the judge sees. For the eye-check only; it is NOT
part of the entry (it lives in the repo root, not in screenshots/)."""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = ['01-cover.jpg', '02-cockpit.jpg', '03-board.jpg', '04-title.jpg']
W, COVER_H, SMALL_H, GAP = 768, 480, 155, 6

ims = []
for name in SHOTS:
    p = os.path.join(HERE, 'screenshots', name)
    ims.append(Image.open(p).convert('RGB'))

cover = ims[0]
cover = cover.resize((W, COVER_H), Image.LANCZOS)
smalls = [im.resize((248, SMALL_H), Image.LANCZOS) for im in ims[1:]]

sheet = Image.new('RGB', (W, COVER_H + GAP + SMALL_H), (6, 10, 24))
sheet.paste(cover, (0, 0))
x = 0
for sm in smalls:
    sheet.paste(sm, (x, COVER_H + GAP))
    x += 248 + GAP
out = os.path.join(HERE, 'contact-sheet.jpg')
sheet.save(out, 'JPEG', quality=85)
print(f'{out}: {os.path.getsize(out)} bytes, {sheet.size[0]}x{sheet.size[1]}')
