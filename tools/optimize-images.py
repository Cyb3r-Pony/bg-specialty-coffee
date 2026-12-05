#!/usr/bin/env python3
"""Create optimised WebP copies of every site image in images/opt/.

Run from the repo root after adding new photos:
    pip install pillow
    python3 tools/optimize-images.py

Originals stay where they are; data.js keeps pointing at them and the site
loads the matching images/opt/... .webp automatically.
"""
import os
from PIL import Image, ImageOps

SRC = 'images'
DST = os.path.join(SRC, 'opt')
MAX_W = {'cities': 1800, 'site-images': 1200}   # everything else: 960
QUALITY = {'cities': 70}                         # everything else: 72

def save(im, out, width, quality):
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(out, 'WEBP', quality=quality, method=6)

def main():
    before = after = 0
    for folder, _, files in os.walk(SRC):
        if folder.startswith(DST):
            continue
        for name in files:
            if not name.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')) or name.startswith('favicon'):
                continue
            path = os.path.join(folder, name)
            rel = os.path.relpath(path, SRC)
            group = rel.split(os.sep)[0]
            out = os.path.join(DST, os.path.splitext(rel)[0] + '.webp')
            if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(path):
                continue  # already up to date
            im = ImageOps.exif_transpose(Image.open(path))
            im = im.convert('RGBA' if group == 'site-images' and im.mode in ('RGBA', 'LA', 'P') else 'RGB')
            save(im, out, MAX_W.get(group, 960), QUALITY.get(group, 72))
            if group == 'cities':  # smaller copy for the city tiles on the home page
                save(im, os.path.join(DST, 'cities-sm', os.path.splitext(name)[0] + '.webp'), 720, 68)
            before += os.path.getsize(path)
            after += os.path.getsize(out)
            print('optimised', rel)
    if before:
        print(f'{before / 1e6:.1f} MB -> {after / 1e6:.1f} MB')
    else:
        print('All images already optimised.')

if __name__ == '__main__':
    main()
