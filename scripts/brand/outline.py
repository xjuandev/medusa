"""Turns a soft mask (0 to 1 per pixel) into SVG path data, with no extra packages.

1. Marching squares: walks the 0.5 line between pixels, with sub-pixel
   precision taken from how far each pixel is from 0.5.
2. Douglas-Peucker: drops points that change the outline by less than `tolerance` px.

Holes come out as their own loops: draw the path with fill-rule="evenodd".
"""

import numpy as np

LEVEL = 0.5

# For each cell, which of its four edges the line crosses, as pairs to join.
# Corners: 1 top-left, 2 top-right, 4 bottom-right, 8 bottom-left (inside = above LEVEL).
# Edges: 't' top, 'r' right, 'b' bottom, 'l' left.
SEGMENTS = {
    1: [('l', 't')], 2: [('t', 'r')], 3: [('l', 'r')], 4: [('r', 'b')],
    6: [('t', 'b')], 7: [('l', 'b')], 8: [('b', 'l')], 9: [('b', 't')],
    11: [('b', 'r')], 12: [('r', 'l')], 13: [('r', 't')], 14: [('t', 'l')],
}


def trace(mask: np.ndarray, tolerance: float = 0.4) -> list:
    """Closed outlines of where mask > 0.5, as lists of (x, y) in pixels."""
    field = np.pad(mask.astype(float), 1)  # a border of zeros closes every outline
    inside = field > LEVEL
    code = inside[:-1, :-1] * 1 + inside[:-1, 1:] * 2 + inside[1:, 1:] * 4 + inside[1:, :-1] * 8

    def point(key):
        # An edge point: ('h', y, x) between (y, x) and (y, x + 1); ('v', y, x) between (y, x) and (y + 1, x).
        kind, y, x = key
        a = field[y, x]
        b = field[y, x + 1] if kind == 'h' else field[y + 1, x]
        t = (LEVEL - a) / (b - a)
        return (x + t - 1, y - 1) if kind == 'h' else (x - 1, y + t - 1)  # minus the padding

    def edge(y, x, side):
        return {'t': ('h', y, x), 'b': ('h', y + 1, x), 'l': ('v', y, x), 'r': ('v', y, x + 1)}[side]

    neighbors = {}
    for y, x in zip(*np.nonzero((code > 0) & (code < 15))):
        c = int(code[y, x])
        if c in (5, 10):  # a saddle: the cell's middle decides which corners connect
            middle = field[y:y + 2, x:x + 2].mean() > LEVEL
            pairs = [('l', 't'), ('r', 'b')] if (c == 5) != middle else [('t', 'r'), ('b', 'l')]
        else:
            pairs = SEGMENTS[c]
        for a, b in pairs:
            ka, kb = edge(y, x, a), edge(y, x, b)
            neighbors.setdefault(ka, []).append(kb)
            neighbors.setdefault(kb, []).append(ka)

    loops, seen = [], set()
    for start in neighbors:
        if start in seen:
            continue
        loop, previous, current = [], None, start
        while current not in seen:
            seen.add(current)
            loop.append(point(current))
            options = [k for k in neighbors[current] if k != previous]
            previous, current = current, (options[0] if options else start)
        if len(loop) >= 3:
            loops.append(simplify(loop, tolerance))
    return [loop for loop in loops if len(loop) >= 3]


def simplify(points: list, tolerance: float) -> list:
    """Douglas-Peucker on a closed loop: split at the point farthest from the first."""
    pts = np.array(points)
    far = int(np.argmax(((pts - pts[0]) ** 2).sum(axis=1)))
    return _dp(pts[: far + 1], tolerance)[:-1] + _dp(np.vstack([pts[far:], pts[:1]]), tolerance)[:-1]


def _dp(pts: np.ndarray, tolerance: float) -> list:
    start, end = pts[0], pts[-1]
    if len(pts) < 3:
        return [tuple(start), tuple(end)]
    line = end - start
    length = np.hypot(*line)
    offsets = pts - start
    if length == 0:
        distances = np.hypot(offsets[:, 0], offsets[:, 1])
    else:
        distances = np.abs(line[0] * offsets[:, 1] - line[1] * offsets[:, 0]) / length
    worst = int(np.argmax(distances))
    if distances[worst] <= tolerance:
        return [tuple(start), tuple(end)]
    return _dp(pts[: worst + 1], tolerance)[:-1] + _dp(pts[worst:], tolerance)


def path_data(loops: list, scale: float = 1.0) -> str:
    """SVG "d" for the loops, one decimal: plenty for an icon."""
    def fmt(v):
        return f'{v * scale:.1f}'.rstrip('0').rstrip('.')

    return ''.join('M' + ' '.join(f'{fmt(x)} {fmt(y)}' for x, y in loop) + 'Z' for loop in loops)
