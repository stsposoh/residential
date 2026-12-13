/**
 * @file: scene-ways.ts
 * @description: "Three ways to live": draws each panel's looping video over its DOM box, bent onto a cylinder about the screen centre so the panels bow away at the edges
 * @dependencies: three, ./renderer, index.html (.way__video)
 * @created: 2026-12-13
 */
import { Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, TextureLoader, Vector2, Vector4, VideoTexture, type Texture } from 'three';
import { registerPass } from './renderer';

const FOV = 35;
// cylinder radius in viewport widths: the screen edge sits about 0.55 rad round it
const RADIUS = 0.9;

const vertexShader = /* glsl */ `
  uniform vec4 uRect;
  uniform vec2 uViewport;
  uniform float uDistance;
  uniform float uRadius;
  uniform float uBend;
  varying vec2 vUv;
  varying float vAngle;

  void main() {
    vUv = uv;
    // the DOM box in pixels about the screen centre, y up
    float x = uRect.x + uv.x * uRect.z - uViewport.x * 0.5;
    float y = uViewport.y * 0.5 - (uRect.y + (1.0 - uv.y) * uRect.w);
    float angle = x / uRadius;
    vAngle = angle * uBend;
    vec3 bent = vec3(uRadius * sin(angle), y, -uRadius * (1.0 - cos(angle)));
    vec3 point = mix(vec3(x, y, 0.0), bent, uBend);
    gl_Position = projectionMatrix * vec4(point.xy, point.z - uDistance, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying float vAngle;

  void main() {
    vec4 texel = texture2D(uMap, vUv);
    // the far edges fall slightly into shadow
    gl_FragColor = vec4(texel.rgb * (1.0 - 0.35 * smoothstep(0.1, 0.6, abs(vAngle))), 1.0);
  }
`;

export const createWaysScene = ({ videos, wide, onActive }: { videos: HTMLVideoElement[]; wide: MediaQueryList; onActive(active: boolean): void }) => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 1, 100000);
  const geometry = new PlaneGeometry(1, 1, 48, 1);
  const loader = new TextureLoader();
  const state = { bend: 0, width: 1, height: 1 };

  // the poster stands in until the clip has a frame; both are sampled raw, like the DOM shows them
  const panels = videos.map((video) => {
    const poster: Texture = loader.load(video.poster);
    const live = new VideoTexture(video);
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      depthTest: false,
      uniforms: {
        uMap: { value: poster },
        uRect: { value: new Vector4(0, 0, 1, 1) },
        uViewport: { value: new Vector2(1, 1) },
        uDistance: { value: 1 },
        uRadius: { value: 1 },
        uBend: { value: 0 },
      },
    });
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { video, poster, live, material, mesh };
  });

  let drawn = false;
  registerPass('ways', {
    resize(width, height) {
      state.width = width;
      state.height = height;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    activate(active) {
      drawn = false;
      if (!active) onActive(false);
    },
    render(renderer) {
      if (!wide.matches) return;
      const distance = state.height / 2 / Math.tan((FOV * Math.PI) / 360);
      for (const panel of panels) {
        const rect = panel.video.getBoundingClientRect();
        const uniforms = panel.material.uniforms;
        uniforms.uRect.value.set(rect.left, rect.top, rect.width, rect.height);
        uniforms.uViewport.value.set(state.width, state.height);
        uniforms.uDistance.value = distance;
        uniforms.uRadius.value = RADIUS * state.width;
        uniforms.uBend.value = state.bend;
        uniforms.uMap.value = panel.video.readyState >= 2 ? panel.live : panel.poster;
        panel.mesh.visible = rect.right > 0 && rect.left < state.width && rect.bottom > 0 && rect.top < state.height;
      }
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, camera);
      // the DOM videos hide only once the bent copies are on screen
      if (!drawn) {
        drawn = true;
        onActive(true);
      }
    },
  });

  return {
    setBend(next: number) {
      state.bend = next;
    },
  };
};
