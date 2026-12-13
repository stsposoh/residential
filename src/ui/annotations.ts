/**
 * @file: annotations.ts
 * @description: Architect's notes anchored to the maquette: each anchor is projected every update, its leader, ring or dimension line draws in over its scroll window, and it hides when off-screen, turned away or occluded
 * @dependencies: three, index.html (.maquette__stage, .note[data-note])
 * @created: 2026-12-13
 */
import { type Camera, type Mesh, Raycaster, Vector3 } from 'three';

type Window = [number, number];

type NoteSpec =
  | { kind: 'leader'; from: number[]; towards: number[]; offset: [number, number]; window: Window }
  | { kind: 'ring'; centre: number[]; radius: number; offset: [number, number]; window: Window }
  | { kind: 'dimension'; from: number[]; towards: number[]; height: number; offset: [number, number]; window: Window };

// facade anchors are found by casting from `from` along `towards`, so they sit on the actual surface
const SPECS: Record<string, NoteSpec> = {
  river: { kind: 'leader', from: [0, 48, 400], towards: [0, 0, -1], offset: [70, -90], window: [0.02, 0.36] },
  terraces: { kind: 'leader', from: [30, 22, 400], towards: [0, 0, -1], offset: [-80, -60], window: [0.14, 0.46] },
  courtyard: { kind: 'ring', centre: [-72, 0.5, -32], radius: 16, offset: [60, -80], window: [0.32, 0.52] },
  kiln: { kind: 'leader', from: [-400, 30, 80], towards: [1, 0, 0], offset: [90, -70], window: [0.46, 0.82] },
  towers: { kind: 'dimension', from: [-400, 30, -30], towards: [1, 0, 0], height: 99, offset: [-60, 0], window: [0.66, 1] },
};

const EDGE = 0.08;
const OCCLUSION_MS = 120;
const SVG_NS = 'http://www.w3.org/2000/svg';

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};

interface Anchor {
  note: HTMLElement;
  spec: NoteSpec;
  point: Vector3;
  normal: Vector3 | null;
  top: Vector3 | null;
  path: SVGPathElement;
  dot: SVGCircleElement;
  hidden: boolean;
  checkedAt: number;
}

export const createAnnotations = (stage: HTMLElement, camera: Camera, occluders: Mesh[]) => {
  const raycaster = new Raycaster();
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.classList.add('maquette__lines');
  svg.setAttribute('aria-hidden', 'true');
  stage.prepend(svg);
  stage.classList.add('is-live');

  const anchors: Anchor[] = [];
  for (const note of stage.querySelectorAll<HTMLElement>('.note[data-note]')) {
    const spec = SPECS[note.dataset.note ?? ''];
    if (!spec) continue;
    let point: Vector3;
    let normal: Vector3 | null = null;
    if (spec.kind === 'ring') {
      point = new Vector3().fromArray(spec.centre);
    } else {
      raycaster.set(new Vector3().fromArray(spec.from), new Vector3().fromArray(spec.towards).normalize());
      const hit = raycaster.intersectObjects(occluders, false)[0];
      if (!hit?.face) continue;
      point = hit.point.clone();
      normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      // the dimension stands a few metres off the facade so it reads apart from the edge
      if (spec.kind === 'dimension') point.addScaledVector(normal, 8).setY(1);
    }
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('pathLength', '1');
    path.setAttribute('stroke-dasharray', '1 1');
    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('r', spec.kind === 'leader' ? '3' : '0');
    svg.append(path, dot);
    const top = spec.kind === 'dimension' ? point.clone().setY(spec.height) : null;
    anchors.push({ note, spec, point, normal, top, path, dot, hidden: true, checkedAt: 0 });
  }

  const width = () => stage.clientWidth;
  const height = () => stage.clientHeight;
  const toScreen = (world: Vector3) => {
    const ndc = world.clone().project(camera);
    return { x: ((ndc.x + 1) / 2) * width(), y: ((1 - ndc.y) / 2) * height(), inFront: ndc.z < 1, inside: Math.abs(ndc.x) < 0.92 && Math.abs(ndc.y) < 0.88 };
  };

  const isOccluded = (world: Vector3) => {
    const eye = camera.getWorldPosition(new Vector3());
    const direction = world.clone().sub(eye);
    const distance = direction.length();
    raycaster.set(eye, direction.normalize());
    raycaster.far = distance - 2;
    const blocked = raycaster.intersectObjects(occluders, false).length > 0;
    raycaster.far = Infinity;
    return blocked;
  };

  // keeps the whole label box on the stage; side is the direction the label extends from its point
  const clampLabel = (note: HTMLElement, point: { x: number; y: number }, side: number) => {
    const margin = 8;
    const extent = note.offsetWidth;
    const min = side > 0 ? margin : margin + extent;
    const max = side > 0 ? width() - margin - extent : width() - margin;
    return { x: Math.min(Math.max(point.x, min), Math.max(min, max)), y: point.y };
  };

  const ringPath = (centre: Vector3, radius: number) => {
    const points = Array.from({ length: 33 }, (_, index) => {
      const angle = (index / 32) * Math.PI * 2;
      return toScreen(centre.clone().add(new Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius)));
    });
    const d = points.map((p, index) => `${index ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
    const top = points.reduce((best, p) => (p.y < best.y ? p : best));
    return { d, top };
  };

  const update = (progress: number) => {
    const now = performance.now();
    const eye = camera.getWorldPosition(new Vector3());
    svg.setAttribute('viewBox', `0 0 ${width()} ${height()}`);

    for (const anchor of anchors) {
      const { spec, note, path, dot } = anchor;
      const [start, end] = spec.window;
      const drawn = smoothstep(start, start + EDGE, progress);
      const shown = drawn * (1 - smoothstep(end - EDGE, end, progress));
      if (shown <= 0) {
        note.style.opacity = '0';
        path.style.opacity = '0';
        dot.style.opacity = '0';
        continue;
      }

      const base = toScreen(anchor.point);
      const facing = !anchor.normal || anchor.normal.dot(eye.clone().sub(anchor.point)) > 0;
      if (now - anchor.checkedAt > OCCLUSION_MS) {
        anchor.checkedAt = now;
        const probe = anchor.top ? anchor.point.clone().lerp(anchor.top, 0.5) : anchor.spec.kind === 'ring' ? anchor.point.clone().setY(3) : anchor.point;
        anchor.hidden = !base.inFront || !base.inside || !facing || isOccluded(probe);
      }

      let d: string;
      let label: { x: number; y: number };
      const [dx, dy] = spec.offset;
      if (spec.kind === 'ring') {
        const ring = ringPath(anchor.point, spec.radius);
        d = ring.d;
        label = { x: ring.top.x + dx, y: ring.top.y + dy };
        d += `M${ring.top.x.toFixed(1)} ${ring.top.y.toFixed(1)}L${label.x.toFixed(1)} ${label.y.toFixed(1)}`;
      } else if (anchor.top) {
        const top = toScreen(anchor.top);
        const tick = 7;
        d = `M${base.x} ${base.y}L${top.x} ${top.y}M${base.x - tick} ${base.y}L${base.x + tick} ${base.y}M${top.x - tick} ${top.y}L${top.x + tick} ${top.y}`;
        label = { x: (base.x + top.x) / 2 + dx, y: (base.y + top.y) / 2 + dy };
      } else {
        // a label that would leave the stage hangs on the other side of its anchor
        const fits = dx > 0 ? base.x + dx + 16 + note.offsetWidth < width() : base.x + dx - 16 - note.offsetWidth > 0;
        const side = fits ? Math.sign(dx) : -Math.sign(dx);
        label = clampLabel(note, { x: base.x + (Math.abs(dx) + 16) * side, y: base.y + dy }, side);
        d = `M${base.x} ${base.y}L${label.x - side * 16} ${label.y}L${label.x} ${label.y}`;
        note.dataset.side = side < 0 ? 'left' : 'right';
      }

      path.setAttribute('d', d);
      path.style.strokeDashoffset = String(1 - drawn);
      dot.setAttribute('cx', String(base.x));
      dot.setAttribute('cy', String(base.y));
      const opacity = anchor.hidden ? '0' : String(shown);
      path.style.opacity = opacity;
      dot.style.opacity = opacity;
      note.style.opacity = anchor.hidden ? '0' : String(smoothstep(0.5, 1, drawn) * shown);
      if (spec.kind !== 'leader') {
        note.dataset.side = dx < 0 ? 'left' : 'right';
        label = clampLabel(note, label, Math.sign(dx) || 1);
      }
      note.style.transform = `translate(${label.x}px, ${label.y}px)`;
    }
  };

  return { update };
};
