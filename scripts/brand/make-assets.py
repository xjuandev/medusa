"""Builds the brand assets in public/brand/ from the original logo.

Run: python3 scripts/brand/make-assets.py   (needs Pillow and numpy)

The original (public/assets/logo.jpeg) is an image: white snakes and indigo
accents on navy, with a sound-wave emblem in the face. This script:

1. Clears the face: inside the face outline, every bluish pixel becomes navy.
2. Draws the new face: calm closed eyes and a mouth of voice bars
   ("her gaze no longer petrifies: she talks and listens").
3. Unmixes every pixel into navy + white + indigo. The share of white and
   indigo is the pixel's opacity, so the background becomes transparent with
   smooth edges and the snakes can be recolored for light or dark backgrounds.
4. Writes the logos, the favicons (a vector SVG traced from the mark, and an
   .ico for older browsers), the app icons for iOS and Android, and the image
   shown when the link is shared (with the app's own font, from npm).
"""

import io
import json
import struct
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from outline import path_data, trace

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'public/assets/logo.jpeg'
OUT = ROOT / 'public/brand'
# Browsers and crawlers ask for /favicon.ico on their own, so it lives at the root.
FAVICON_ICO = ROOT / 'public/favicon.ico'
FONT = ROOT / 'node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2'

SLATE_DARK = (15, 23, 42)  # #0F172A
INDIGO = (79, 70, 229)  # #4F46E5
INDIGO_ELECTRIC = (99, 102, 241)  # #6366F1
WHITE = (255, 255, 255)

# Where the face is in the 1024 px original: a point inside it, below the emblem.
FACE_SEED = (600, 512)  # (y, x)
# The mouth: five voice bars, in the original's pixels. The app draws the same bars live
# on top of the mouthless mark (src/brand/face.json tells it where), so they can move.
MOUTH = {'heights': (16, 34, 50, 34, 16), 'width': 10, 'gap': 8, 'cx': 512, 'cy': 585}
FACE_JSON = ROOT / 'src/brand/face.json'


def face_mask(rgb: np.ndarray) -> np.ndarray:
    """The face's inside: everything reachable from FACE_SEED without crossing white."""
    white = rgb.min(axis=2) > 170
    seen = np.zeros(white.shape, bool)
    queue = deque([FACE_SEED])
    seen[FACE_SEED] = True
    while queue:
        y, x = queue.popleft()
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if not seen[ny, nx] and not white[ny, nx]:
                seen[ny, nx] = True
                queue.append((ny, nx))
    # Grow it 3 px so the emblem's soft edges are inside too.
    for _ in range(3):
        grown = seen.copy()
        grown[1:] |= seen[:-1]
        grown[:-1] |= seen[1:]
        grown[:, 1:] |= seen[:, :-1]
        grown[:, :-1] |= seen[:, 1:]
        seen = grown
    return seen


def clear_face(rgb: np.ndarray, navy: np.ndarray) -> np.ndarray:
    bluish = (rgb[:, :, 2] - rgb[:, :, 0]) > 25  # the white outline and its grey edges stay
    out = rgb.copy()
    out[face_mask(rgb) & bluish] = navy
    return out


def mouth_bars():
    """The five bars as (left, top, width, height) in the original's pixels."""
    heights, width, gap = MOUTH['heights'], MOUTH['width'], MOUTH['gap']
    x = MOUTH['cx'] - (len(heights) * width + (len(heights) - 1) * gap) / 2
    bars = []
    for h in heights:
        bars.append((x, MOUTH['cy'] - h / 2, width, h))
        x += width + gap
    return bars


def draw_face(image: Image.Image, indigo: tuple, mouth: bool = True) -> Image.Image:
    """Calm closed eyes and (optionally) a mouth of five voice bars, drawn 4x larger then shrunk for smooth edges."""
    s = 4
    layer = Image.new('RGBA', (image.width * s, image.height * s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    for cx in (470, 554):
        draw.arc([(cx - 20) * s, 492 * s, (cx + 20) * s, 522 * s], start=200, end=340, fill=WHITE, width=7 * s)
    for x, y, w, h in mouth_bars() if mouth else []:
        draw.rounded_rectangle([x * s, y * s, (x + w) * s, (y + h) * s], radius=w / 2 * s, fill=indigo)
    layer = layer.resize(image.size, Image.LANCZOS)
    out = image.convert('RGBA')
    out.alpha_composite(layer)
    return out.convert('RGB')


def unmix(rgb: np.ndarray, navy: np.ndarray, indigo: np.ndarray):
    """Each pixel = navy + a_white * (white - navy) + a_indigo * (indigo - navy): solve for the two shares."""
    basis = np.stack([np.array(WHITE, float) - navy, indigo - navy], axis=1)  # 3 x 2
    solve = np.linalg.pinv(basis)  # 2 x 3, least squares
    shares = (rgb.reshape(-1, 3) - navy) @ solve.T
    shares = np.clip(shares, 0, 1)
    total = shares.sum(axis=1, keepdims=True)
    shares = np.where(total > 1, shares / np.maximum(total, 1e-6), shares)
    h, w, _ = rgb.shape
    return shares[:, 0].reshape(h, w), shares[:, 1].reshape(h, w)


def paint(white_share, indigo_share, snakes: tuple, accents: tuple) -> Image.Image:
    """The mark in the given colors on a transparent background."""
    alpha = np.clip(white_share + indigo_share, 0, 1)
    safe = np.maximum(alpha, 1e-6)[..., None]
    color = (white_share[..., None] * np.array(snakes) + indigo_share[..., None] * np.array(accents)) / safe
    rgba = np.dstack([np.clip(color, 0, 255), alpha * 255]).astype('uint8')
    return Image.fromarray(rgba, 'RGBA')


class SquareCrop:
    """The mark's own box, made square, with padding around it (a share of its size).
    Measured once on the full mark, then applied to every version, so they line up."""

    def __init__(self, mark: Image.Image, padding: float):
        self.box = mark.getchannel('A').point(lambda a: 255 if a > 12 else 0).getbbox()
        left, top, right, bottom = self.box
        self.side = round(max(right - left, bottom - top) * (1 + 2 * padding))
        self.offset = ((self.side - (right - left)) // 2 - left, (self.side - (bottom - top)) // 2 - top)

    def __call__(self, mark: Image.Image) -> Image.Image:
        canvas = Image.new('RGBA', (self.side, self.side), (0, 0, 0, 0))
        left, top, _, _ = self.box
        canvas.paste(mark.crop(self.box), (left + self.offset[0], top + self.offset[1]))
        return canvas

    def point(self, x: float, y: float, size: int):
        """A point of the original, in a square of `size` px made from this crop."""
        scale = size / self.side
        return ((x + self.offset[0]) * scale, (y + self.offset[1]) * scale)


def on_background(mark: Image.Image, size: int, background: tuple, mark_share: float) -> Image.Image:
    """The mark centered on a solid square, taking mark_share of its width."""
    canvas = Image.new('RGBA', (size, size), background + (255,))
    inner = round(size * mark_share)
    small = mark.resize((inner, inner), Image.LANCZOS)
    canvas.alpha_composite(small, ((size - inner) // 2, (size - inner) // 2))
    return canvas.convert('RGB')


def zoom_on_face(mark: Image.Image, share: float) -> Image.Image:
    """The central part of the mark (the face and the first snakes), for sizes where the rest is noise."""
    side = round(mark.width * share)
    offset = (mark.width - side) // 2
    nudge = round(mark.width * 0.03)  # the face sits a little below the center
    return mark.crop((offset, offset + nudge, offset + side, offset + side + nudge))


def write_ico(path: Path, images: list) -> None:
    """An .ico with one PNG per size (Pillow 9 can only shrink a single image for all of them)."""
    pngs = []
    for image in images:
        buffer = io.BytesIO()
        image.save(buffer, 'PNG', optimize=True)
        pngs.append((image.width, buffer.getvalue()))
    header = struct.pack('<HHH', 0, 1, len(pngs))
    offset = len(header) + 16 * len(pngs)
    entries, data = b'', b''
    for size, png in pngs:
        entries += struct.pack('<BBBBHHII', size % 256, size % 256, 0, 0, 1, 32, len(png), offset + len(data))
        data += png
    path.write_bytes(header + entries + data)


def favicon_svg(mark_alpha: Image.Image, accents_alpha: Image.Image) -> str:
    """The mark as vectors on the brand's dark rounded square: snakes in white, accents in indigo."""
    size, share = mark_alpha.width, 0.92
    margin = size * (1 - share) / 2
    snakes = path_data(trace(np.asarray(mark_alpha) / 255))
    accents = path_data(trace(np.asarray(accents_alpha) / 255))
    hex_of = lambda rgb: '#%02X%02X%02X' % rgb
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">'
        f'<rect width="{size}" height="{size}" rx="{size * 0.2:g}" fill="{hex_of(SLATE_DARK)}"/>'
        f'<g transform="translate({margin:g} {margin:g}) scale({share})" fill-rule="evenodd">'
        f'<path fill="{hex_of(WHITE)}" d="{snakes}"/>'
        f'<path fill="{hex_of(INDIGO_ELECTRIC)}" d="{accents}"/>'
        '</g></svg>\n'
    )


def font(size: int, weight: int) -> ImageFont.FreeTypeFont:
    """Plus Jakarta Sans at a weight of its variable axis (200 to 800)."""
    loaded = ImageFont.truetype(str(FONT), size)
    loaded.set_variation_by_axes([weight])
    return loaded


def share_image(mark: Image.Image) -> Image.Image:
    """1200 x 630, the size link previews use: the mark, the name and what it does."""
    image = Image.new('RGBA', (1200, 630), SLATE_DARK + (255,))
    image.alpha_composite(mark.resize((400, 400), Image.LANCZOS), (90, 115))
    draw = ImageDraw.Draw(image)
    draw.text((560, 150), 'Medusa', font=font(96, 800), fill=WHITE)
    draw.text((560, 255), 'Interviews', font=font(96, 800), fill=INDIGO_ELECTRIC)
    subtitle = font(32, 500)
    for i, line in enumerate(('Practica tu entrevista técnica', 'en inglés, con voz, para una', 'oferta real.')):
        draw.text((564, 390 + i * 44), line, font=subtitle, fill=(203, 213, 225))
    return image.convert('RGB')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rgb = np.asarray(Image.open(SOURCE).convert('RGB')).astype(float)
    navy = np.median(rgb[:40, :40].reshape(-1, 3), axis=0)
    bluish = rgb[(rgb[:, :, 2] - rgb[:, :, 0] > 120) & (rgb[:, :, 2] > 200)]
    indigo = np.median(bluish, axis=0)

    cleared = Image.fromarray(clear_face(rgb, navy).astype('uint8'))
    indigo_rgb = tuple(int(v) for v in indigo)
    with_face = np.asarray(draw_face(cleared, indigo_rgb)).astype(float)
    white_share, indigo_share = unmix(with_face, navy, indigo)
    mouthless = np.asarray(draw_face(cleared, indigo_rgb, mouth=False)).astype(float)
    mouthless_white, mouthless_indigo = unmix(mouthless, navy, indigo)

    # Logos with a transparent background: for light pages and for dark ones.
    crop = SquareCrop(paint(white_share, indigo_share, SLATE_DARK, INDIGO), padding=0.02)
    on_light = crop(paint(white_share, indigo_share, SLATE_DARK, INDIGO))
    on_dark = crop(paint(white_share, indigo_share, WHITE, INDIGO_ELECTRIC))
    # 512 px for big places (the landing), 160 px for the header (40 px on a 4x screen).
    # A mark of three colors needs no millions: a 128-color palette keeps the soft edges.
    for name, mark in (('mark-on-light', on_light), ('mark-on-dark', on_dark)):
        for size, suffix in ((512, ''), (160, '-160')):
            small = mark.resize((size, size), Image.LANCZOS)
            small.quantize(128, method=Image.FASTOCTREE).save(OUT / f'{name}{suffix}.png', optimize=True)

    # The talking face: the same marks without the mouth, and where the mouth goes
    # (in a 512 x 512 square), for the app to draw its bars live.
    for name, snakes, accents in (('face-on-light', SLATE_DARK, INDIGO), ('face-on-dark', WHITE, INDIGO_ELECTRIC)):
        face = crop(paint(mouthless_white, mouthless_indigo, snakes, accents)).resize((512, 512), Image.LANCZOS)
        face.quantize(128, method=Image.FASTOCTREE).save(OUT / f'{name}.png', optimize=True)
    bars = []
    for x, y, w, h in mouth_bars():
        (left, top), (right, bottom) = crop.point(x, y, 512), crop.point(x + w, y + h, 512)
        bars.append({'x': round(left, 2), 'y': round(top, 2), 'width': round(right - left, 2), 'height': round(bottom - top, 2)})
    FACE_JSON.parent.mkdir(parents=True, exist_ok=True)
    FACE_JSON.write_text(json.dumps({'size': 512, 'bars': bars}, indent=2) + '\n')

    # Favicon, vector: traced from the mark's own shapes (snakes and eyes, then the indigo
    # accents and mouth on top), so it is sharp on any screen and weighs a few KB.
    no_white = np.zeros_like(white_share)
    mark_alpha = crop(paint(white_share, indigo_share, WHITE, WHITE)).resize((512, 512), Image.LANCZOS).getchannel('A')
    accents_alpha = crop(paint(no_white, indigo_share, WHITE, WHITE)).resize((512, 512), Image.LANCZOS).getchannel('A')
    (OUT / 'favicon.svg').write_text(favicon_svg(mark_alpha, accents_alpha))

    # Favicon, .ico for browsers without SVG favicons. At 16 px the outer snakes are noise,
    # so that size zooms in on the face (dark face, indigo mouth, framed by the hair).
    favicon = on_background(on_dark, 256, SLATE_DARK, 0.96)
    face_only = on_background(zoom_on_face(on_dark, 0.72), 256, SLATE_DARK, 1.0)
    sizes = [face_only.resize((16, 16), Image.LANCZOS)] + [favicon.resize((n, n), Image.LANCZOS) for n in (32, 48)]
    write_ico(FAVICON_ICO, sizes)

    # iOS: full square (iOS rounds the corners itself), 15% margin on each side.
    on_background(on_dark, 180, SLATE_DARK, 0.70).save(OUT / 'apple-touch-icon.png', optimize=True)
    # Android / PWA: "any" icons, and a maskable one whose mark stays inside the 66% safe circle.
    on_background(on_dark, 192, SLATE_DARK, 0.80).save(OUT / 'icon-192.png', optimize=True)
    on_background(on_dark, 512, SLATE_DARK, 0.80).save(OUT / 'icon-512.png', optimize=True)
    on_background(on_dark, 512, SLATE_DARK, 0.54).save(OUT / 'icon-maskable-512.png', optimize=True)

    share_image(on_dark).save(OUT / 'share.png', optimize=True)

    for path in [*sorted(OUT.iterdir()), FAVICON_ICO]:
        print(f'{path.name:24} {path.stat().st_size / 1024:>6.1f} KB')


if __name__ == '__main__':
    sys.setrecursionlimit(10_000)  # outline.py simplifies outlines recursively
    main()
