"""
@file: ink-edge.py
@description: Dev-only: renders the tileable ragged ink edge used as the paper sections' mask (public/media/edge-top.webp, edge-bottom.webp)
@dependencies: numpy, pillow; usage: python ink-edge.py <out-dir>
@created: 2026-12-13
"""
import sys

import numpy as np
from PIL import Image

W, H = 2048, 512
rng = np.random.default_rng(7)


def periodic_noise(cells, seed):
    """1D value noise that wraps over W, smoothstep-interpolated."""
    values = np.random.default_rng(seed).random(cells)
    x = np.arange(W) / W * cells
    i = np.floor(x).astype(int)
    f = x - i
    u = f * f * (3 - 2 * f)
    return values[i % cells] * (1 - u) + values[(i + 1) % cells] * u


def periodic_noise_2d(cx, cy, seed):
    values = np.random.default_rng(seed).random((cy + 1, cx))
    x = np.arange(W) / W * cx
    y = np.arange(H) / H * cy
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - ix, y - iy
    ux, uy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a = values[np.ix_(iy, ix % cx)]
    b = values[np.ix_(iy, (ix + 1) % cx)]
    c = values[np.ix_(iy + 1, ix % cx)]
    d = values[np.ix_(iy + 1, (ix + 1) % cx)]
    top = a * (1 - ux) + b * ux
    bottom = c * (1 - ux) + d * ux
    return top * (1 - uy[:, None]) + bottom * uy[:, None]


def edge(seed):
    # the same recipe as the hero's ink flood: a soft wandering front, sparse capillary fingers, a fibrous soak ahead of it
    front = 0.5 + (periodic_noise(5, seed) - 0.5) * 0.22 + (periodic_noise(19, seed + 1) - 0.5) * 0.07 + (periodic_noise(160, seed + 2) - 0.5) * 0.012
    fingers = periodic_noise(70, seed + 3) ** 5 * 0.2 * periodic_noise(13, seed + 4) + periodic_noise(170, seed + 5) ** 8 * 0.1
    level = front + fingers
    y = (np.arange(H) / H)[:, None]
    soft = 1.5 / H
    ink = np.clip((level[None, :] - y) / soft + 0.5, 0, 1)
    fibre = periodic_noise_2d(240, 90, seed + 6) * periodic_noise_2d(100, 56, seed + 7)
    soak = np.clip((y - level[None, :]) / 0.06, 0, 1)
    bleed = (1 - soak) * np.clip((fibre - 0.05) / 0.3, 0, 1) * 0.85 * (y > level[None, :])
    paper = 1 - np.maximum(ink, bleed)
    return (paper * 255).astype(np.uint8)


out = sys.argv[1]
for name, seed, flip in (('edge-top', 11, False), ('edge-bottom', 23, True)):
    alpha = edge(seed)
    if flip:
        alpha = alpha[::-1]
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[..., 3] = alpha
    Image.fromarray(rgba, 'RGBA').save(f'{out}/{name}.webp', lossless=True, quality=100, method=6)
    print(name, 'done')
