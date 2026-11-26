"""Prepare the Lantern Night image set.

The key visual is Jane's own artwork and is used whole — no crop, no overlay.
Everything else comes out of the partnership PDF, where it is labelled
"概念示意 / Concept visual" or "情境參考 / Mood reference". Those captions travel
with the photographs onto the page: none of this is a photograph of a past
Lantern Night, and the page must never imply it is.

Run:  python3 tools/prepare_lantern_images.py
"""
import os
import sys
from PIL import Image, ImageOps

# Where the source artwork was when this ran. They are not in the repository:
# the key visual is Jane's original file and the rest were extracted from the
# partnership PDF. Pass a directory to point the script somewhere else:
#   python3 tools/prepare_lantern_images.py /path/to/sources
# It expects <sources>/pdfimg, <sources>/small and <sources>/keyvisual.png.
SCRATCH = sys.argv[1] if len(sys.argv) > 1 else '/tmp/lantern-night-sources'
PDFIMG = os.path.join(SCRATCH, 'pdfimg')
SMALL = os.path.join(SCRATCH, 'small')
KEYVIS = os.path.join(SCRATCH, 'keyvisual.png')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(ROOT, 'img')
EVENT = os.path.join(ROOT, 'content', 'events', 'lantern-night-2027', 'images')

# slot -> (source, width, height, vertical crop bias)
SHARED = {
    # Sits in /img because meta.json's hero must: it is the Open Graph image.
    'ln-keyvisual.jpg': (KEYVIS, 1672, 941, .5),
    'ln-og.jpg':        (KEYVIS, 1200, 630, .5),
}

PIECE = {
    # ── the lantern experience ───────────────────────────────────────────
    'ln-lantern-family.jpg': (f'{PDFIMG}/p01_x129.jpeg', 1000, 1250, .5),
    'ln-moment.jpg':         (f'{PDFIMG}/p01_x196.jpeg', 1600, 900, .5),
    # ── market and community ─────────────────────────────────────────────
    'ln-taiwan-bites.jpg':   (f'{PDFIMG}/p01_x267.jpeg', 960, 1200, .5),
    'ln-market-street.jpg':  (f'{PDFIMG}/p01_x34.jpeg', 960, 1200, .5),
    'ln-crowd.jpg':          (f'{PDFIMG}/p01_x972.jpeg', 1800, 560, .5),
    'ln-community.jpg':      (f'{PDFIMG}/p01_x889.jpeg', 960, 1200, .42),
    # ── the site plan has to stay legible, so it keeps its own ratio ──────
    'ln-siteplan.jpg':       (f'{PDFIMG}/p01_x453.jpeg', 1672, 941, .5),
    # ── five experiences ─────────────────────────────────────────────────
    'ln-exp-food.jpg':       (f'{SMALL}/p8_x400.jpeg', 480, 600, .5),
    'ln-exp-lights.jpg':     (f'{SMALL}/p8_x408.jpeg', 409, 511, .5),
    'ln-exp-music.jpg':      (f'{SMALL}/p8_x416.jpeg', 460, 575, .5),
    'ln-exp-market.jpg':     (f'{SMALL}/p8_x424.jpeg', 450, 562, .5),
    'ln-exp-play.jpg':       (f'{SMALL}/p8_x432.jpeg', 327, 409, .5),
}


def crop_to(im, tw, th, bias):
    """Cover-crop to the target ratio, never upscaling past the source."""
    im = ImageOps.exif_transpose(im).convert('RGB')
    sw, sh = im.size
    target = tw / th
    if sw / sh > target:                      # too wide -> trim the sides
        nw, nh = int(round(sh * target)), sh
        left, top = (sw - nw) // 2, 0
    else:                                     # too tall -> trim top/bottom
        nw, nh = sw, int(round(sw / target))
        left, top = 0, int(round((sh - nh) * bias))
    im = im.crop((left, top, left + nw, top + nh))
    if tw > nw:                               # cap, rather than invent pixels
        tw, th = nw, int(round(nw / target))
    return im.resize((tw, th), Image.LANCZOS)


def run():
    missing = [p for p in (PDFIMG, SMALL, KEYVIS) if not os.path.exists(p)]
    if missing:
        raise SystemExit(
            'Source artwork not found:\n  ' + '\n  '.join(missing) +
            '\n\nThis script regenerates the Lantern Night image set from the '
            'original artwork, which is not kept in the repository. The images '
            'it produces are already committed under img/ and '
            'content/events/lantern-night-2027/images/ — you only need this if '
            'you are replacing the source photographs.')
    os.makedirs(EVENT, exist_ok=True)
    total = 0
    for dest_dir, table in ((IMG, SHARED), (EVENT, PIECE)):
        for name, (src, w, h, bias) in table.items():
            im = crop_to(Image.open(src), w, h, bias)
            dest = os.path.join(dest_dir, name)
            im.save(dest, 'JPEG', quality=76, subsampling=2,
                    optimize=True, progressive=True)
            size = os.path.getsize(dest)
            total += size
            where = 'img' if dest_dir is IMG else 'content/.../images'
            print(f'  {where:22s} {name:26s} {im.size[0]}x{im.size[1]:<5d} '
                  f'{size/1024:6.1f} KB')
    print(f'\n{len(SHARED) + len(PIECE)} files, {total/1024:.0f} KB total')


if __name__ == '__main__':
    run()
