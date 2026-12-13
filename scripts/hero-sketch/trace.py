"""
@file: trace.py
@description: Dev-only: turns the CAM-HERO buffers into ordered pen strokes in photo pixel space (src/data/hero-sketch*.json) and the ripple's building mask (public/media/*-mask.webp)
@dependencies: numpy, opencv-python-headless, scikit-image, skan; buffers from run.mjs; usage: python trace.py <buffers-dir> <photo> <out-json> <out-mask.webp>
@created: 2026-12-13
"""
import json
import sys

import cv2
import numpy as np
from skan import Skeleton
from skimage.morphology import skeletonize

buffers, p1_path, out_json, out_mask = sys.argv[1:5]

# ground, paths and curbs: treated like sky so only their meeting line with buildings is drawn
GROUND_GROUPS = {'terrain', 'roads', 'borders'}
DEPTH_RANGE = 1000

normal = cv2.imread(f'{buffers}/normal.png', cv2.IMREAD_UNCHANGED)
depth_px = cv2.imread(f'{buffers}/depth.png', cv2.IMREAD_UNCHANGED)
id_px = cv2.imread(f'{buffers}/id.png', cv2.IMREAD_UNCHANGED)
alpha = normal[..., 3] > 0

normals = normal[..., :3][..., ::-1].astype(np.float32) / 255 * 2 - 1
normals /= np.linalg.norm(normals, axis=2, keepdims=True) + 1e-6
depth = (depth_px[..., 2].astype(np.float32) * 256 + depth_px[..., 1]) / 65535 * DEPTH_RANGE
# OpenCV reads BGR; the id colour is R high, B low
labels = (id_px[..., 2].astype(np.int64) << 16) | (id_px[..., 1].astype(np.int64) << 8) | id_px[..., 0]
labels[~alpha] = -1

# one region per building: meshes share a name prefix (Cube_1_0, Cube_2_0 … → Cube)
meta = json.load(open(f'{buffers}/meta.json'))
group_of_label = {((index + 1) * 0x9E3779) & 0xFFFFFF: name.rsplit('_', 2)[0] for index, name in enumerate(meta['meshes'])}
labels[np.isin(labels, [label for label, group in group_of_label.items() if group in GROUND_GROUPS])] = -2
building = labels >= 0

silhouette = np.zeros(labels.shape, bool)
occlusion = np.zeros(labels.shape, bool)
crease = np.zeros(labels.shape, bool)
band = np.zeros(labels.shape, bool)
for dy, dx in [(0, 1), (1, 0)]:
    a = (slice(0, labels.shape[0] - dy), slice(0, labels.shape[1] - dx))
    b = (slice(dy, None), slice(dx, None))
    differ = labels[a] != labels[b]
    both = building[a] & building[b]
    rel_jump = np.abs(depth[a] - depth[b]) / np.maximum(np.minimum(depth[a], depth[b]), 1)
    angle = np.sum(normals[a] * normals[b], axis=2)
    silhouette[a] |= differ & (building[a] ^ building[b])
    occlusion[a] |= both & (rel_jump > 0.03)
    crease[a] |= both & ~differ & (angle < np.cos(np.radians(40))) & (rel_jump <= 0.03)
    band[a] |= both & differ & (rel_jump <= 0.03)

group_names = sorted(set(group_of_label.values()) - GROUND_GROUPS)
groups = np.full(labels.shape, -1, np.int32)
for label, name in group_of_label.items():
    if name in group_names:
        groups[labels == label] = group_names.index(name)
groups[labels < 0] = -1

strokes = []
kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
for group in range(len(group_names)):
    region = cv2.morphologyEx((groups == group).astype(np.uint8), cv2.MORPH_OPEN, kernel)
    if region.sum() < 600:
        continue
    contours, _ = cv2.findContours(region, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    group_depth = np.median(depth[region > 0])
    for contour in contours:
        points = contour.reshape(-1, 2)
        if cv2.contourArea(contour) < 1500:
            continue
        # keep boundary points that sit in front of sky, ground or a farther building
        keep = np.zeros(len(points), bool)
        for i, (x, y) in enumerate(points):
            y0, y1, x0, x1 = max(y - 3, 0), min(y + 4, labels.shape[0]), max(x - 3, 0), min(x + 4, labels.shape[1])
            outside = (groups[y0:y1, x0:x1] != group)
            if not outside.any():
                continue
            other_depth = np.where(groups[y0:y1, x0:x1] >= 0, depth[y0:y1, x0:x1], np.inf)[outside]
            keep[i] = np.any(other_depth > depth[y, x] * 1.01)
        # split the closed contour into runs of kept points
        if keep.all():
            runs = [np.vstack([points, points[:1]])]
        else:
            shift = int(np.argmin(keep))
            rolled_points, rolled_keep = np.roll(points, -shift, axis=0), np.roll(keep, -shift)
            runs, current = [], []
            for point, flag in zip(rolled_points, rolled_keep):
                if flag:
                    current.append(point)
                elif current:
                    runs.append(np.array(current)); current = []
            if current:
                runs.append(np.array(current))
        for run in runs:
            if len(run) > 15:
                strokes.append({'points': run.astype(np.float32), 'primary': True})

# long creases and floor bands inside a building, away from its outline
outline = np.zeros(labels.shape, np.uint8)
for stroke in strokes:
    cv2.polylines(outline, [stroke['points'].astype(np.int32)], False, 1, 9)
inner = (crease | band) & (outline == 0)
skeleton = skeletonize(cv2.dilate(inner.astype(np.uint8), np.ones((2, 2), np.uint8)) > 0)
graph = Skeleton(skeleton)
lengths = graph.path_lengths()
for index in range(graph.n_paths):
    if lengths[index] > 140:
        strokes.append({'points': graph.path_coordinates(index)[:, ::-1].astype(np.float32), 'primary': False})

p1 = cv2.imread(p1_path)
height, width = p1.shape[:2]


def fit_to_photo():
    """Scale + offset that lays the model's edges onto the photo's edges (chamfer distance, coarse to fine)."""
    gray = cv2.bilateralFilter(cv2.cvtColor(p1, cv2.COLOR_BGR2GRAY), 9, 40, 9)
    distance = cv2.distanceTransform(255 - cv2.Canny(gray, 40, 110), cv2.DIST_L2, 5)
    ys, xs = np.nonzero(silhouette | occlusion | crease | band)
    pick = np.random.default_rng(0).choice(len(xs), min(60000, len(xs)), replace=False)
    xs, ys = xs[pick].astype(np.float32), ys[pick].astype(np.float32)

    def cost(sx, sy, tx, ty):
        x, y = xs * sx + tx, ys * sy + ty
        inside = (x >= 0) & (x < width - 1) & (y >= 0) & (y < height - 1)
        return np.mean(np.minimum(distance[y[inside].astype(int), x[inside].astype(int)], 15))

    base_x, base_y = width / labels.shape[1], height / labels.shape[0]
    base_ty = (height - labels.shape[0] * max(base_x, base_y)) / 2
    best = (np.inf, max(base_x, base_y), max(base_x, base_y), 0.0, base_ty)
    for step_scale, step_shift, span in [(0.005, 5, 6), (0.001, 1, 5)]:
        _, sx0, sy0, tx0, ty0 = best
        for sx in sx0 + np.arange(-span, span + 1) * step_scale:
            for sy in sy0 + np.arange(-span, span + 1) * step_scale:
                for tx in tx0 + np.arange(-span, span + 1) * step_shift:
                    for ty in ty0 + np.arange(-span, span + 1) * step_shift:
                        value = cost(sx, sy, tx, ty)
                        if value < best[0]:
                            best = (value, sx, sy, tx, ty)
    print(f'fit: scale {best[1]:.4f} × {best[2]:.4f}, offset {best[3]:.1f}, {best[4]:.1f}, edge distance {best[0]:.2f}')
    return best[1:]


SX, SY, TX, TY = fit_to_photo()


def to_p1(points):
    return np.stack([points[:, 0] * SX + TX, points[:, 1] * SY + TY], axis=1).astype(np.float32)


def overshoot(points, amount):
    """Architect's overshoot: extend both ends along their tangent."""
    if len(points) < 2:
        return points
    start_dir = points[0] - points[min(3, len(points) - 1)]
    end_dir = points[-1] - points[max(-4, -len(points))]
    start_dir /= np.linalg.norm(start_dir) + 1e-6
    end_dir /= np.linalg.norm(end_dir) + 1e-6
    return np.vstack([points[0] + start_dir * amount, points, points[-1] + end_dir * amount])


paths = []
for stroke in strokes:
    simplified = cv2.approxPolyDP(to_p1(stroke['points']).reshape(-1, 1, 2), 1.0, False).reshape(-1, 2)
    if stroke['primary']:
        simplified = overshoot(simplified, 6.0)
    simplified[:, 0] = np.clip(simplified[:, 0], 0, width)
    simplified[:, 1] = np.clip(simplified[:, 1], 0, height)
    length = float(np.sum(np.linalg.norm(np.diff(simplified, axis=0), axis=1)))
    if length < 12:
        continue
    paths.append({'points': simplified, 'length': length, 'outline': stroke['primary']})

# greedy pen order: start top-left, always continue from the nearest free end
ordered = []
cursor = np.array([0.0, 0.0])
remaining = list(range(len(paths)))
while remaining:
    best, best_dist, flip = None, np.inf, False
    for index in remaining:
        for reverse in (False, True):
            start = paths[index]['points'][-1] if reverse else paths[index]['points'][0]
            dist = np.linalg.norm(start - cursor)
            if dist < best_dist:
                best, best_dist, flip = index, dist, reverse
    remaining.remove(best)
    points = paths[best]['points'][::-1] if flip else paths[best]['points']
    ordered.append({'points': points, 'length': paths[best]['length'], 'outline': paths[best]['outline']})
    cursor = points[-1]


def fmt(value):
    return f'{value:.1f}'.removesuffix('.0')


def to_d(points):
    return 'M' + 'L'.join(f'{fmt(x)} {fmt(y)}' for x, y in points)


data = {
    'width': width,
    'height': height,
    'strokes': [{'d': to_d(p['points']), 'length': round(p['length'], 1), 'outline': p['outline']} for p in ordered],
}
with open(out_json, 'w') as file:
    json.dump(data, file, separators=(',', ':'))

# building mask for the ripple shader: small, softened, single channel in a WebP
mask = cv2.warpAffine(building.astype(np.uint8) * 255, np.float32([[SX, 0, TX], [0, SY, TY]]), (width, height), flags=cv2.INTER_NEAREST)
small = cv2.resize(mask, (width // 4, height // 4), interpolation=cv2.INTER_AREA)
cv2.imwrite(out_mask, cv2.GaussianBlur(small, (0, 0), 2), [cv2.IMWRITE_WEBP_QUALITY, 80])

total = sum(p['length'] for p in ordered)
print(f'{len(ordered)} strokes, total length {total:.0f} px (P1 space), outline strokes {sum(s["primary"] for s in strokes)}')
