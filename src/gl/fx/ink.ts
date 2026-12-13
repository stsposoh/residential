/**
 * @file: ink.ts
 * @description: Ink flood: a quad over an element's box where ink soaks up from the bottom edge with a noisy, fingered front
 * @dependencies: three
 * @created: 2026-12-13
 */
import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, type WebGLRenderer } from 'three';

export interface InkState {
  /** element whose box the ink fills */
  target: HTMLElement | null;
  /** 0 = dry, 1 = the box is fully covered */
  progress: number;
}

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uProgress;
  uniform float uSpan;
  uniform float uTime;
  uniform float uPx;
  varying vec2 vUv;

  const vec3 INK = vec3(0.043, 0.047, 0.059);

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  float noise(float x) {
    return noise(vec2(x, 0.5));
  }

  void main() {
    float x = vUv.x * uSpan;
    float y = vUv.y;
    float t = uTime * 0.08;
    float front = (noise(x * 1.7 + t) - 0.5) * 0.09 + (noise(x * 6.5 - t) - 0.5) * 0.03 + (noise(vec2(x, y) * 40.0) - 0.5) * 0.006;
    // capillary fingers: sparse thin runs ahead of the front
    float fingers = pow(noise(x * 22.0 + 3.7), 5.0) * 0.1 * noise(x * 4.0 + 1.3) + pow(noise(x * 55.0 + 11.0), 8.0) * 0.05;
    // margins keep the front below the box at 0 and above it at 1
    float level = mix(-0.25, 1.25, uProgress) + front + fingers * smoothstep(0.0, 0.15, uProgress);

    float edge = uPx * 1.5;
    float solid = smoothstep(y - edge, y + edge, level);
    // a fibrous half-tone where the ink is still soaking in, just ahead of the front
    float fibre = noise(vec2(x * 60.0, y * 45.0)) * noise(vec2(x * 25.0, y * 28.0) + 7.0);
    float bleed = smoothstep(level + 0.05, level, y) * smoothstep(0.05, 0.35, fibre) * 0.85;
    float alpha = max(solid, bleed);
    gl_FragColor = vec4(INK * alpha, alpha);
  }
`;

export const createInkFlood = () => {
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, -10, 10);
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    premultipliedAlpha: true,
    depthTest: false,
    uniforms: {
      uProgress: { value: 0 },
      uSpan: { value: 1 },
      uTime: { value: 0 },
      uPx: { value: 0.001 },
    },
  });
  const quad = new Mesh(new PlaneGeometry(1, 1), material);
  scene.add(quad);

  const state: InkState = { target: null, progress: 0 };

  const resize = (width: number, height: number) => {
    Object.assign(camera, { left: 0, right: width, top: 0, bottom: -height });
    camera.updateProjectionMatrix();
  };

  const render = (renderer: WebGLRenderer, time: number) => {
    if (!state.target || state.progress <= 0) return;
    const rect = state.target.getBoundingClientRect();
    quad.position.set(rect.left + rect.width / 2, -(rect.top + rect.height / 2), 0);
    quad.scale.set(rect.width, rect.height, 1);
    const uniforms = material.uniforms;
    uniforms.uProgress.value = state.progress;
    // noise runs in ~800 px units so the front keeps its grain on narrow screens
    uniforms.uSpan.value = rect.width / 800;
    uniforms.uTime.value = time;
    uniforms.uPx.value = 1 / rect.height;
    renderer.render(scene, camera);
  };

  return {
    state,
    resize,
    render,
    setState(next: Partial<InkState>) {
      Object.assign(state, next);
    },
  };
};
