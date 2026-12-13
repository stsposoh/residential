/**
 * @file: scene-finale.ts
 * @description: Finale pass behind "Book a viewing": the maquette back at CAM-HERO as white clay, dissolving in soft patches into ivory edge lines (depth and normal discontinuities) on the ink ground, so the page ends on the sketch it began with
 * @dependencies: three, ./materials/clay (shared wave uniforms), ./renderer
 * @created: 2026-12-13
 */
import {
  Color,
  DepthTexture,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshNormalMaterial,
  type Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from 'three';
import { wave } from './materials/clay';
import { getRenderer, registerPass } from './renderer';

interface Pose {
  position: number[];
  target: number[];
}

const INK = 0x1a1411;
// the camera sways about the orbit centre, a few degrees either way
const SWAY = MathUtils.degToRad(3);
const SWAY_SPEED = 0.05;
const SWAY_CENTRE = new Vector3(0, 25, 0);

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  #include <packing>
  uniform sampler2D tColor;
  uniform sampler2D tNormal;
  uniform sampler2D tDepth;
  uniform vec2 uTexel;
  uniform float uAspect;
  uniform float uDissolve;
  uniform float uNear;
  uniform float uFar;
  uniform float uQuiet;
  varying vec2 vUv;

  const vec3 INK = vec3(0.102, 0.078, 0.067);
  const vec3 LINE = vec3(0.925, 0.902, 0.859);
  const vec3 BRASS = vec3(0.722, 0.608, 0.369);

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  float viewZ(vec2 uv) {
    return -perspectiveDepthToViewZ(texture2D(tDepth, uv).r, uNear, uFar);
  }

  vec3 toSrgb(vec3 c) {
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }

  void main() {
    // edges: a cross of neighbours, normals for creases and depth (relative) for outlines
    vec3 n = texture2D(tNormal, vUv).rgb;
    float z = viewZ(vUv);
    float edgeN = 0.0;
    float edgeZ = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 o = vec2(i == 0 ? 1.0 : i == 1 ? -1.0 : 0.0, i == 2 ? 1.0 : i == 3 ? -1.0 : 0.0) * uTexel;
      edgeN += length(texture2D(tNormal, vUv + o).rgb - n);
      edgeZ += abs(viewZ(vUv + o) - z) / z;
    }
    float line = max(smoothstep(0.35, 0.8, edgeN), smoothstep(0.012, 0.04, edgeZ));

    // the clay goes in soft patches; a thin brass rim runs ahead of the gaps
    vec2 p = vUv * vec2(uAspect, 1.0);
    float grain = noise(p * 3.0) * 0.65 + noise(p * 11.0) * 0.25 + noise(p * 40.0) * 0.1;
    float level = mix(-0.15, 1.15, uDissolve);
    float gone = smoothstep(grain - 0.04, grain + 0.04, level);
    float rim = smoothstep(0.05, 0.0, abs(level - grain - 0.06)) * step(0.001, uDissolve) * (1.0 - gone);

    // held back under the copy and the form: the maquette reads as a ground, not a picture
    vec3 clay = mix(INK, toSrgb(texture2D(tColor, vUv).rgb), 0.5 * uQuiet);
    vec3 colour = mix(clay, INK, gone);
    colour = mix(colour, BRASS, rim * 0.6);
    colour = mix(colour, LINE, line * mix(0.12, 0.34, gone) * uQuiet);
    gl_FragColor = vec4(colour, 1.0);
  }
`;

/** Registers the finale pass on a copy of the model (geometry and materials shared); returns the dissolve control. */
export const createFinale = (model: Object3D, pose: Pose, fovFor: (aspect: number) => number) => {
  const scene = new Scene();
  scene.background = new Color(INK);
  scene.add(model);
  // soft daylight clay, dimmed so the form above it reads
  const sun = new DirectionalLight(0xfff4e6, 1.3);
  sun.position.set(-120, 240, 330);
  scene.add(sun, new HemisphereLight(0xe4e9f2, 0x2a2420, 0.9));

  const camera = new PerspectiveCamera(38, 1, 20, 2000);
  const base = new Vector3().fromArray(pose.position).sub(SWAY_CENTRE);
  const target = new Vector3().fromArray(pose.target);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const colorTarget = new WebGLRenderTarget(1, 1, { samples: 4 });
  const normalTarget = new WebGLRenderTarget(1, 1);
  normalTarget.depthTexture = new DepthTexture(1, 1);
  const normals = new MeshNormalMaterial();

  const composite = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      tColor: { value: colorTarget.texture },
      tNormal: { value: normalTarget.texture },
      tDepth: { value: normalTarget.depthTexture },
      uTexel: { value: new Vector2() },
      uAspect: { value: 1 },
      uDissolve: { value: 0 },
      uNear: { value: camera.near },
      uFar: { value: camera.far },
      uQuiet: { value: 1 },
    },
    depthTest: false,
    depthWrite: false,
  });
  const quadScene = new Scene();
  const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quadScene.add(new Mesh(new PlaneGeometry(2, 2), composite));

  // the scene passes only redraw when the picture can change: the sway, a resize, a return to the section
  let stale = true;

  registerPass('finale', {
    layer: 'back',
    activate(active) {
      if (active) stale = true;
    },
    resize(width, height) {
      const ratio = getRenderer()?.getPixelRatio() ?? 1;
      const pixelWidth = Math.floor(width * ratio);
      const pixelHeight = Math.floor(height * ratio);
      colorTarget.setSize(pixelWidth, pixelHeight);
      normalTarget.setSize(pixelWidth, pixelHeight);
      composite.uniforms.uTexel.value.set(1 / pixelWidth, 1 / pixelHeight);
      composite.uniforms.uAspect.value = width / height;
      // on a portrait screen the form sits right over the maquette
      composite.uniforms.uQuiet.value = width < height ? 0.6 : 1;
      camera.aspect = width / height;
      camera.fov = fovFor(camera.aspect);
      camera.updateProjectionMatrix();
      stale = true;
    },
    render(renderer, time) {
      if (!reduced) stale = true;
      if (!stale) {
        renderer.render(quadScene, quadCamera);
        return;
      }
      stale = false;
      const angle = reduced ? 0 : Math.sin(time * SWAY_SPEED) * SWAY;
      camera.position.copy(base).applyAxisAngle(camera.up, angle).add(SWAY_CENTRE);
      camera.lookAt(target);

      // the shared clay materials draw pure clay while the wave reads 0; the complex pass gets its value back after
      const waveValue = wave.uWave.value;
      wave.uWave.value = 0;
      const shadows = renderer.shadowMap.enabled;
      renderer.shadowMap.enabled = false;
      renderer.setRenderTarget(colorTarget);
      renderer.render(scene, camera);
      scene.overrideMaterial = normals;
      renderer.setRenderTarget(normalTarget);
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
      renderer.setRenderTarget(null);
      renderer.render(quadScene, quadCamera);
      renderer.shadowMap.enabled = shadows;
      wave.uWave.value = waveValue;
    },
  });

  return {
    /** 0 = white maquette, 1 = only the sketch lines */
    setDissolve(amount: number) {
      composite.uniforms.uDissolve.value = MathUtils.clamp(amount, 0, 1);
    },
  };
};
