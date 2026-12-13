"""
@file: trace-signature.py
@description: Dev-only: skeletonises the script raster from signature.mjs into left-to-right centre-line strokes for the mask reveal (src/data/signature-*.json)
@dependencies: numpy, opencv-python-headless, scikit-image, skan; usage: python trace-signature.py <signature-dir> <out-json>
@created: 2026-12-13
"""
import json
import sys

import cv2
import numpy as np
from skan import Skeleton
from skimage.morphology import skeletonize

folder, out_json = sys.argv[1:3]
meta = json.load(open(f'{folder}/text.json'))
ink = cv2.imread(f'{folder}/text.png', cv2.IMREAD_GRAYSCALE) < 128

# the widest stroke sets the mask brush: wide enough to cover the glyph around its centre line
half_width = cv2.distanceTransform(ink.astype(np.uint8), cv2.DIST_L2, 5).max()
graph = Skeleton(skeletonize(ink))

strokes = []
for index in range(graph.n_paths):
    points = graph.path_coordinates(index)[:, ::-1].astype(np.float32)
    if len(points) < 4:
        continue
    if points[-1, 0] < points[0, 0]:
        points = points[::-1]
    points = cv2.approxPolyDP(points.reshape(-1, 1, 2), 0.6, False).reshape(-1, 2)
    length = float(np.sum(np.linalg.norm(np.diff(points, axis=0), axis=1)))
    strokes.append({'points': points, 'length': length, 'x': float(points[:, 0].min())})

strokes.sort(key=lambda stroke: stroke['x'])


def fmt(value):
    return f'{value:.1f}'.removesuffix('.0')


data = {
    'text': meta['text'],
    'width': meta['width'],
    'height': meta['height'],
    'x': round(meta['x'], 2),
    'baseline': round(meta['baseline'], 2),
    'fontSize': meta['fontSize'],
    'brush': round(float(half_width) * 2 + 4, 1),
    'strokes': [{'d': 'M' + 'L'.join(f'{fmt(x)} {fmt(y)}' for x, y in s['points']), 'length': round(s['length'], 1)} for s in strokes],
}
with open(out_json, 'w') as file:
    json.dump(data, file, separators=(',', ':'))
print(f'{len(strokes)} strokes, brush {data["brush"]} px, total {sum(s["length"] for s in strokes):.0f} px')
