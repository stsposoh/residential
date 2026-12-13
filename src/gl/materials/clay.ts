/**
 * @file: clay.ts
 * @description: Maquette material: the model's own material rendered as clay until a world-space wave from the courtyard turns it back, layer by layer, with a brass glow on the front and warm light in some windows
 * @dependencies: three
 * @created: 2026-12-13
 */
import { Color, type MeshStandardMaterial, Vector3 } from 'three';

export interface ClayLayer {
  /** clay tone before the wave arrives */
  clay: Color;
  /** metres the layer lags behind the wave front */
  delay: number;
  /** draws the brass line on the front */
  front: boolean;
  /** some window panes light up once materialised */
  windows: boolean;
}

/** shared by every maquette material */
export const wave = {
  uWave: { value: 0 },
  uCentre: { value: new Vector3() },
  uLights: { value: 0 },
  /** 0–1: more windows come on for the night scene, each at its own moment */
  uNight: { value: 0 },
};

const BRASS = 'vec3(0.72, 0.55, 0.28)';
const WARM = 'vec3(1.0, 0.62, 0.3)';

export const toClay = (source: MeshStandardMaterial, layer: ClayLayer) => {
  const material = source.clone();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wave, {
      uClay: { value: layer.clay },
      uDelay: { value: layer.delay },
    });

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vClayWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvClayWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vClayWorld;
        uniform float uWave;
        uniform vec3 uCentre;
        uniform float uLights;
        uniform float uNight;
        uniform vec3 uClay;
        uniform float uDelay;
        float clayHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float clayNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(clayHash(i), clayHash(i + vec2(1.0, 0.0)), u.x), mix(clayHash(i + vec2(0.0, 1.0)), clayHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }`,
      )
      .replace(
        'void main() {',
        `void main() {
        // rising from the ground as it spreads, so the front crosses facades on a slant
        // height is taken from the centre, which moves with the maquette while it rises
        float clayHeight = vClayWorld.y - uCentre.y;
        float clayDistance = length(vClayWorld.xz - uCentre.xz) + clayHeight * 0.6 + (clayNoise(vClayWorld.xz * 0.04) - 0.5) * 36.0 + (clayNoise(vClayWorld.xz * 0.3 + clayHeight * 0.1) - 0.5) * 6.0;
        // the noise can push points near the centre below zero, which would read as made before the wave starts
        float clayFront = uWave - uDelay - max(clayDistance, 0.0);
        float made = smoothstep(0.0, 6.0, clayFront);`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 sourceColor = diffuseColor.rgb;
        // the source alpha stays: glass railings read as fine lines on the clay instead of solid plates
        diffuseColor.rgb = mix(uClay, diffuseColor.rgb, made);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.9, roughnessFactor, made);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(0.0, metalnessFactor, made);')
      .replace('#include <normal_fragment_maps>', 'vec3 clayNormal = normal;\n#include <normal_fragment_maps>\nnormal = normalize(mix(clayNormal, normal, made));')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        ${layer.front ? `totalEmissiveRadiance += ${BRASS} * 0.8 * exp(-pow(clayFront / 0.7, 2.0)) * step(0.5, uWave);` : ''}
        ${
          layer.windows
            ? `float pane = smoothstep(0.04, 0.09, sourceColor.b - sourceColor.r) * (1.0 - smoothstep(0.3, 0.42, dot(sourceColor, vec3(0.333))));
        #ifdef USE_MAP
        vec2 litCell = floor(vMapUv * vec2(6.0, 10.0));
        float litHash = clayHash(litCell);
        float lit = max(step(0.75, litHash), step(0.35, litHash) * step(clayHash(litCell + 17.3), uNight));
        #else
        float lit = 0.0;
        #endif
        totalEmissiveRadiance += ${WARM} * 2.4 * pane * lit * made * uLights;`
            : ''
        }`,
      );
  };
  // one program per layer: the layer constants are baked into the shader text
  material.customProgramCacheKey = () => `clay:${layer.front}:${layer.windows}`;
  return material;
};
