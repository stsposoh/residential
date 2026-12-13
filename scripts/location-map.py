"""
@file: location-map.py
@description: Dev-only: draws the location map of the fictional district (river, docks, streets, Linden Park, metro, school, centre, the quarter and four walking routes) as hand-wobbled ink strokes and writes the SVG into index.html between the map markers
@dependencies: none (standard library); usage: python3 scripts/location-map.py
@created: 2026-12-13
"""
import math
import random
import re
from pathlib import Path

W, H = 1200, 760
random.seed(12)


def smooth_noise(count, amplitude, waves=3):
    """Low-frequency wobble: a few sine waves with random phases."""
    parts = [(random.uniform(0.5, 1.0) / (k + 1), random.uniform(0.6, 1.4) * (k + 1), random.uniform(0, math.tau)) for k in range(waves)]
    total = sum(p[0] for p in parts)
    return [amplitude * sum(a * math.sin(f * math.pi * i / max(count - 1, 1) + ph) for a, f, ph in parts) / total for i in range(count)]


def resample(points, step=6.0):
    out = [points[0]]
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        length = math.hypot(x1 - x0, y1 - y0)
        n = max(1, int(length / step))
        for i in range(1, n + 1):
            t = i / n
            out.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))
    return out


def catmull(points, samples=8):
    """Centripetal-ish Catmull-Rom through the control points, sampled to a polyline."""
    pts = [points[0]] + points + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for s in range(samples):
            t = s / samples
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3) for k in (0, 1)))
    out.append(points[-1])
    return out


def wobble(points, amplitude=1.6, overshoot=4.0, curve=False):
    """A pen line through the points: smooth sideways drift, a slight overshoot at both ends."""
    line = catmull(points) if curve else resample(points)
    if overshoot:
        (ax, ay), (bx, by) = line[0], line[1]
        d = math.hypot(bx - ax, by - ay) or 1
        line.insert(0, (ax - (bx - ax) / d * overshoot, ay - (by - ay) / d * overshoot))
        (ax, ay), (bx, by) = line[-1], line[-2]
        d = math.hypot(bx - ax, by - ay) or 1
        line.append((ax - (bx - ax) / d * overshoot, ay - (by - ay) / d * overshoot))
    # long lines drift more, as a hand does over a long pull; a faint tremor rides on top
    length = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(line, line[1:]))
    drift = smooth_noise(len(line), amplitude + length * 0.004, 4)
    noise = [value + random.uniform(-0.25, 0.25) for value in drift]
    out = []
    for i, (x, y) in enumerate(line):
        a = line[max(i - 1, 0)]
        b = line[min(i + 1, len(line) - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        d = math.hypot(dx, dy) or 1
        out.append((x - dy / d * noise[i], y + dx / d * noise[i]))
    return 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in out)


def closed(points, amplitude=1.4):
    return wobble(points + [points[0], points[1]], amplitude, overshoot=0, curve=True)


def path(d, cls=None, extra=''):
    c = f' class="{cls}"' if cls else ''
    return f'<path{c} d="{d}"{extra}/>'


def river():
    north = [(-10, 560), (240, 598), (520, 640), (760, 600), (980, 520), (1210, 470)]
    south = [(x + 10, y + 78) for x, y in north]
    lines = [path(wobble(north, 2, 0, True)), path(wobble(south, 2, 0, True))]
    # short flow strokes on the water
    for i in range(26):
        t = (i + random.random() * 0.6) / 26
        k = t * (len(north) - 1)
        j = min(int(k), len(north) - 2)
        f = k - j
        x = north[j][0] + (north[j + 1][0] - north[j][0]) * f + 10 * (0.5)
        y = north[j][1] + (north[j + 1][1] - north[j][1]) * f + random.uniform(18, 60)
        dx = north[j + 1][0] - north[j][0]
        dy = north[j + 1][1] - north[j][1]
        d = math.hypot(dx, dy)
        length = random.uniform(16, 34)
        lines.append(path(wobble([(x, y), (x + dx / d * length, y + dy / d * length)], 0.8, 0), 'map__flow'))
    # the old docks: three piers off the north bank
    for x in (420, 462, 504):
        y = 598 + (x - 240) * (42 / 280)
        lines.append(path(wobble([(x, y - 4), (x + 4, y + 30), (x + 18, y + 30), (x + 14, y - 2)], 0.6, 1)))
    # the bridge to the south bank
    lines.append(path(wobble([(842, 540), (878, 640)], 0.8, 3)))
    lines.append(path(wobble([(866, 532), (902, 632)], 0.8, 3)))
    return lines


def streets():
    runs = [
        [(-10, 190), (1210, 95)],
        [(380, 332), (1210, 266)],
        [(-10, 482), (1210, 386)],
        [(230, -10), (262, 185)],
        [(300, 420), (320, 562)],
        [(468, -10), (548, 566)],
        [(700, -10), (760, 560)],
        [(930, -10), (982, 506)],
        [(640, 372), (1210, 160)],
    ]
    return [path(wobble(run, 1.4, 5)) for run in runs]


def park():
    outline = [(150, 222), (262, 200), (360, 232), (392, 330), (352, 414), (240, 430), (150, 394), (118, 300)]
    lines = [path(closed(outline, 1.8))]
    # tree scribbles: small loops
    for cx, cy in [(190, 260), (238, 246), (296, 262), (176, 322), (330, 300), (222, 356), (284, 372), (318, 352), (190, 384), (256, 300)]:
        r = random.uniform(9, 13)
        loop = [(cx + math.cos(a) * r * random.uniform(0.85, 1.1), cy + math.sin(a) * r * random.uniform(0.85, 1.1)) for a in [i * math.tau / 7 for i in range(7)]]
        lines.append(path(closed(loop, 0.6), 'map__tree'))
    # a winding path across it
    lines.append(path(wobble([(124, 340), (210, 318), (262, 290), (350, 286), (388, 300)], 1, 0, True), 'map__walk'))
    return lines


def landmarks():
    lines = []
    # metro: a ring with an M
    cx, cy, r = 690, 300, 14
    ring = [(cx + math.cos(a) * r, cy + math.sin(a) * r) for a in [i * math.tau / 9 for i in range(9)]]
    lines.append(path(closed(ring, 0.5)))
    lines.append(path(wobble([(cx - 7, cy + 6), (cx - 6, cy - 6), (cx, cy + 2), (cx + 6, cy - 6), (cx + 7, cy + 6)], 0.3, 0)))
    # school: a small house with a flag
    x, y = 412, 232
    lines.append(path(wobble([(x, y + 22), (x, y), (x + 15, y - 12), (x + 30, y), (x + 30, y + 22), (x, y + 22)], 0.6, 1)))
    lines.append(path(wobble([(x + 15, y - 12), (x + 15, y - 30), (x + 27, y - 25), (x + 15, y - 21)], 0.4, 0)))
    # the centre: hatched blocks and a spire
    for bx, by, bw, bh in [(1004, 150, 46, 36), (1062, 140, 52, 40), (1010, 204, 40, 40), (1062, 196, 56, 34), (1126, 178, 40, 46)]:
        lines.append(path(closed([(bx, by), (bx + bw, by - 3), (bx + bw + 2, by + bh), (bx + 1, by + bh + 2)], 0.6)))
        for h in range(1, 4):
            lines.append(path(wobble([(bx + h * bw / 4 - 6, by + bh), (bx + h * bw / 4 + 6, by)], 0.3, 0), 'map__hatch'))
    lines.append(path(wobble([(1090, 196), (1096, 150), (1102, 196)], 0.4, 0)))
    return lines


SITE = [(512, 362), (614, 350), (626, 438), (524, 452)]
ROUTES = {
    'metro': [(600, 356), (640, 330), (672, 314), (684, 312)],
    'park': [(514, 392), (460, 398), (420, 372), (380, 352), (360, 340)],
    'river': [(612, 440), (640, 486), (690, 540), (752, 572), (772, 576)],
    'centre': [(618, 368), (660, 364), (760, 327), (880, 282), (990, 241)],
}


def site():
    lines = [path(closed(SITE, 0.8), 'map__site')]
    for i in range(1, 9):
        t = i / 9
        a = (SITE[0][0] + (SITE[1][0] - SITE[0][0]) * t, SITE[0][1] + (SITE[1][1] - SITE[0][1]) * t)
        b = (SITE[3][0] + (SITE[2][0] - SITE[3][0]) * t, SITE[3][1] + (SITE[2][1] - SITE[3][1]) * t)
        lines.append(path(wobble([a, b], 0.6, 0), 'map__site-hatch'))
    return lines


def routes():
    out = []
    for name, points in ROUTES.items():
        end = points[-1]
        out.append(f'<g class="map__route" data-route="{name}">{path(wobble(points, 1.2, 0, True))}<circle cx="{end[0]}" cy="{end[1]}" r="5"/></g>')
    return out


def group(cls, items):
    return f'<g class="{cls}">' + ''.join(items) + '</g>'


svg = (
    f'<svg class="map__lines" viewBox="0 0 {W} {H}" aria-hidden="true">'
    + group('map__layer map__layer--river', river())
    + group('map__layer map__layer--streets', streets())
    + group('map__layer map__layer--park', park())
    + group('map__layer map__layer--marks', landmarks())
    + group('map__layer map__layer--site', site())
    + group('map__routes', routes())
    + '</svg>'
)

index = Path(__file__).resolve().parent.parent / 'index.html'
html = index.read_text()
pattern = re.compile(r'(<!-- map:start -->).*?(<!-- map:end -->)', re.S)
if not pattern.search(html):
    raise SystemExit('map markers not found in index.html')
index.write_text(pattern.sub(lambda m: m.group(1) + svg + m.group(2), html))
print(f'map written: {len(svg) // 1024} KB')
