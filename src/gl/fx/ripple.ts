/**
 * @file: ripple.ts
 * @description: Hero develop effect: a quad over the photo's box where a ripple front from the ink drop develops P1 (buildings first), with the sketch lines kept on top
 * @dependencies: three
 * @created: 2026-12-13
 */
import {
  CanvasTexture,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector4,
  type WebGLRenderer,
} from 'three';

export interface RippleState {
  /** photo box in client pixels */
  rect: DOMRect;
  /** impact point, 0–1 within the box (y down) */
  impact: { x: number; y: number };
  /** wave front radius in box heights */
  radius: number;
  visible: boolean;
}

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uPhoto;
  uniform sampler2D uMask;
  uniform sampler2D uLines;
  uniform vec4 uCover;
  uniform vec2 uImpact;
  uniform float uAspect;
  uniform float uRadius;
  uniform float uTime;
  uniform float uPx;
  varying vec2 vUv;

  const vec3 INK = vec3(0.102, 0.078, 0.067);
  const vec3 IVORY = vec3(0.925, 0.902, 0.859);

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  void main() {
    vec2 p = vec2(vUv.x * uAspect, vUv.y);
    vec2 toPoint = p - vec2(uImpact.x * uAspect, uImpact.y);
    float dist = length(toPoint);
    float wobble = (noise(p * 7.0 + uTime * 0.3) - 0.5) * 0.05 + (noise(p * 23.0) - 0.5) * 0.015;
    // > 0 behind the front, < 0 ahead of it
    float behind = uRadius + wobble - dist;

    vec2 photoUv = vUv * uCover.xy + uCover.zw;
    float building = texture2D(uMask, photoUv).r;
    // the buildings develop at the front, the city and sky a beat later
    float developed = mix(smoothstep(0.0, 0.08, behind - 0.06), smoothstep(0.0, 0.05, behind), building);

    float rings = sin(behind * 70.0) * exp(-max(behind, 0.0) * 9.0) * smoothstep(-0.01, 0.04, behind);
    vec2 offset = normalize(toPoint + 1e-5) * rings * 0.012;
    vec3 photo = texture2D(uPhoto, photoUv + offset * uCover.xy).rgb;

    // a thin ink rim rides the front
    float rim = exp(-pow(behind / (uPx * 1.5), 2.0)) * step(0.001, uRadius) * (1.0 - smoothstep(0.6, 1.4, uRadius));
    vec3 color = mix(photo, INK, rim * 0.85);
    float alpha = max(developed, rim * 0.8);

    float line = texture2D(uLines, vUv).a * mix(1.0, 0.3, developed);
    vec3 lineColor = mix(INK, IVORY, developed);
    gl_FragColor = vec4(lineColor * line + color * alpha * (1.0 - line), line + alpha * (1.0 - line));
  }
`;

export const createRipple = () => {
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, -10, 10);
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    premultipliedAlpha: true,
    depthTest: false,
    uniforms: {
      uPhoto: { value: new Texture() },
      uMask: { value: new Texture() },
      uLines: { value: new Texture() },
      uCover: { value: new Vector4(1, 1, 0, 0) },
      uImpact: { value: new Vector2(0.5, 0.5) },
      uAspect: { value: 1 },
      uRadius: { value: 0 },
      uTime: { value: 0 },
      uPx: { value: 0.001 },
    },
  });
  const quad = new Mesh(new PlaneGeometry(1, 1), material);
  scene.add(quad);

  let photoSize = { width: 1, height: 1 };
  const state: RippleState = { rect: new DOMRect(), impact: { x: 0.5, y: 0.5 }, radius: 0, visible: false };

  const setSources = (photo: HTMLImageElement, mask: HTMLImageElement, lines: HTMLCanvasElement) => {
    // sampled as raw sRGB and written out unconverted, so the developed frame matches the DOM <img> exactly
    const photoTexture = new Texture(photo);
    photoTexture.needsUpdate = true;
    const maskTexture = new Texture(mask);
    maskTexture.needsUpdate = true;
    const linesTexture = new CanvasTexture(lines);
    material.uniforms.uPhoto.value = photoTexture;
    material.uniforms.uMask.value = maskTexture;
    material.uniforms.uLines.value = linesTexture;
    photoSize = { width: photo.naturalWidth, height: photo.naturalHeight };
  };

  const resize = (width: number, height: number) => {
    Object.assign(camera, { left: 0, right: width, top: 0, bottom: -height });
    camera.updateProjectionMatrix();
  };

  const render = (renderer: WebGLRenderer, time: number) => {
    const { rect } = state;
    quad.position.set(rect.left + rect.width / 2, -(rect.top + rect.height / 2), 0);
    quad.scale.set(rect.width, rect.height, 1);
    // object-fit: cover, centred; uv y runs bottom-up on both the quad and the flipped texture
    const scale = Math.max(rect.width / photoSize.width, rect.height / photoSize.height);
    const span = new Vector2(rect.width / (photoSize.width * scale), rect.height / (photoSize.height * scale));
    const uniforms = material.uniforms;
    uniforms.uCover.value.set(span.x, span.y, (1 - span.x) / 2, (1 - span.y) / 2);
    uniforms.uAspect.value = rect.width / rect.height;
    uniforms.uImpact.value.set(state.impact.x, 1 - state.impact.y);
    uniforms.uRadius.value = state.radius;
    uniforms.uTime.value = time;
    uniforms.uPx.value = 1 / rect.height;
    renderer.render(scene, camera);
  };

  return {
    state,
    setSources,
    resize,
    render,
    setState(next: Partial<RippleState>) {
      Object.assign(state, next);
    },
  };
};
