/**
 * @file: scene-complex.ts
 * @description: Complex pass: the city model as a white clay maquette on the ink ground, rising out of the dark into CAM-HERO (the hero photo's crop), orbiting CAM-ORBIT-A → B → C, materialising under an evening sun on the way to CAM-MATERIAL, then flying through the courtyard to CAM-LOBBY-ENTRY (the first frame of V1)
 * @dependencies: three, three/addons (GLTFLoader, MeshoptDecoder, RoomEnvironment), ./renderer, ./materials/clay, ../data/camera-rig.json, public/model/city.glb
 * @created: 2026-12-13
 */
import {
  ACESFilmicToneMapping,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  MathUtils,
  Mesh,
  type Material,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import rig from '../data/camera-rig.json';
import { type ClayLayer, toClay, wave } from './materials/clay';
import { getRenderer, registerPass } from './renderer';

const INK = 0x1a1411;
const GROUND_NODES = new Set(['terrain', 'roads', 'borders', 'markup']);
const SHADOW_EXTENT = 240;
// the hero photos were rendered at 16:9 and 9:16; the camera reproduces their cover crop
const PHOTO_ASPECT = { landscape: 16 / 9, portrait: 9 / 16 };
// the lobby clips are 16:9 at every size, so the flight frames as they do
const FILM_ASPECT = 16 / 9;
// must match the <source media> of the hero picture
const PORTRAIT_QUERY = '(orientation: portrait) and (max-width: 767px)';

// how far below its place the maquette starts, deep enough to sit under the bottom of the CAM-HERO frame
const RISE = 260;

const ORBIT_CENTRE = new Vector3(0, 25, 0);
// the orbit keeps at least this horizontal field (degrees), within a vertical cap
const MIN_ORBIT_HFOV = 56;
const MAX_ORBIT_FOV = 72;
const PATH_KEYS = ['CAM-HERO', 'CAM-ORBIT-A', 'CAM-ORBIT-B', 'CAM-ORBIT-C', 'CAM-MATERIAL'] as const;
// share of the camera path that belongs to the orbit; the rest leads to CAM-MATERIAL
const ORBIT_SHARE = 0.75;
const COURT_KEYS = ['CAM-COURT-1', 'CAM-COURT-2', 'CAM-COURT-3', 'CAM-LOBBY-ENTRY'] as const;
// the west wing (~90 m) stands between CAM-MATERIAL and the courtyard, so the flight clears its roof, then drops in
const ROOF_CROSSING = { position: [-100, 115, -40], target: [-50, 0, 20], fov: 50 };

// the wave starts in the courtyard; layers lag behind the front in metres
const WAVE_CENTRE = new Vector3(-50, 0, 10);
const WAVE_REACH = 600;
const CLAY = new Color(0xf2efe8);
const GROUND_CLAY = new Color(0xc9c3b8);
const LAYERS: Record<'facade' | 'glass' | 'ground', ClayLayer> = {
  facade: { clay: CLAY, delay: 0, front: true, windows: true },
  glass: { clay: CLAY, delay: 35, front: false, windows: true },
  ground: { clay: GROUND_CLAY, delay: 80, front: false, windows: false },
};
const GLASS_MATERIALS = new Set(['material_3']);
const SITE_MATERIALS = new Set(['material_5', 'material_6']);

// clay daylight → evening: low warm sun behind camera-left at CAM-MATERIAL, blue fill, ink haze
const DAY = { sun: new Vector3(-120, 240, 330), sunColor: new Color(0xfff4e6), sunIntensity: 2.6, sky: new Color(0xe4e9f2), ground: new Color(0x4a443c), fill: 1.6 };
const EVENING = { sun: new Vector3(-330, 55, -360), sunColor: new Color(0xff9a50), sunIntensity: 3.2, sky: new Color(0x3b4f86), ground: new Color(0x2a2420), fill: 0.55 };
const FOG = new Color(0x161a24);

type Pose = { position: number[]; target: number[]; fov: number };

// positions run as (azimuth, height, horizontal radius) about the centre, so the spline swings around the model instead of cutting through it
const toOrbit = ([x, y, z]: number[]) => {
  const dx = x - ORBIT_CENTRE.x;
  const dz = z - ORBIT_CENTRE.z;
  return new Vector3(Math.atan2(dx, dz), y, Math.hypot(dx, dz));
};

// vertical fov that keeps a frame rendered at poseFov and sourceAspect under a cover crop
const coverFov = (poseFov: number, sourceAspect: number, aspect: number) =>
  MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(poseFov / 2)) * Math.min(1, sourceAspect / aspect)));

const isGround = (object: Object3D) => {
  for (let node: Object3D | null = object; node; node = node.parent) {
    if (GROUND_NODES.has(node.name)) return true;
  }
  return false;
};

export const createComplexScene = async () => {
  const scene = new Scene();
  scene.background = new Color(INK);

  const poses: Pose[] = PATH_KEYS.map((key) => rig.poses[key]);
  const pose = poses[0];
  const orbitPath = new CatmullRomCurve3(poses.map((item) => toOrbit(item.position)));
  const targetPath = new CatmullRomCurve3(poses.map((item) => new Vector3().fromArray(item.target)));
  const camera = new PerspectiveCamera(pose.fov, 1, 1, 4000);
  const orbit = new Vector3();
  const target = new Vector3();

  let heroFov = pose.fov;
  let orbitFov = pose.fov;

  let pathProgress = 0;

  const setPath = (progress: number) => {
    pathProgress = MathUtils.clamp(progress, 0, 1);
    // narrow screens open up to a wider field once the camera leaves the hero pose
    camera.fov = MathUtils.lerp(heroFov, orbitFov, MathUtils.smoothstep(pathProgress, 0, 0.3 * ORBIT_SHARE));
    camera.updateProjectionMatrix();
    orbitPath.getPoint(pathProgress, orbit);
    targetPath.getPoint(pathProgress, target);
    camera.position.set(ORBIT_CENTRE.x + Math.sin(orbit.x) * orbit.z, orbit.y, ORBIT_CENTRE.z + Math.cos(orbit.x) * orbit.z);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };
  setPath(0);

  const flightPoses: Pose[] = [rig.poses['CAM-MATERIAL'], ROOF_CROSSING, ...COURT_KEYS.map((key) => rig.poses[key])];
  const flightPath = new CatmullRomCurve3(flightPoses.map((item) => new Vector3().fromArray(item.position)), false, 'centripetal');
  const flightTargets = new CatmullRomCurve3(flightPoses.map((item) => new Vector3().fromArray(item.target)), false, 'centripetal');
  // CAM-MATERIAL keeps the orbit's field; the courtyard poses use the film's cover rule
  const flightFovs = flightPoses.map((item) => item.fov);
  let flightProgress = 0;

  const setFlight = (progress: number) => {
    flightProgress = MathUtils.clamp(progress, 0, 1);
    const span = flightFovs.length - 1;
    const segment = Math.min(Math.floor(flightProgress * span), span - 1);
    const local = MathUtils.smoothstep(flightProgress * span - segment, 0, 1);
    camera.fov = MathUtils.lerp(flightFovs[segment], flightFovs[segment + 1], local);
    camera.updateProjectionMatrix();
    flightPath.getPoint(flightProgress, camera.position);
    flightTargets.getPoint(flightProgress, target);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };

  // low warm key from camera-left so the facades facing the viewer read as white clay; cool sky fill
  const sun = new DirectionalLight(0xfff4e6, 2.6);
  sun.position.set(-120, 240, 330);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -SHADOW_EXTENT, right: SHADOW_EXTENT, top: SHADOW_EXTENT, bottom: -SHADOW_EXTENT, near: 1, far: 900 });
  sun.shadow.bias = -0.0003;
  // about one shadow texel (480 m over 2048 px): less leaves acne as a fine grid on the flat clay
  sun.shadow.normalBias = 0.3;
  sun.shadow.radius = 1;
  const fill = new HemisphereLight(DAY.sky, DAY.ground, DAY.fill);
  scene.add(sun, sun.target, fill);
  scene.fog = new Fog(FOG, 4000, 4001);

  const renderer = getRenderer();
  if (renderer) {
    const pmrem = new PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }
  scene.environmentIntensity = 0;

  const setEvening = (amount: number) => {
    sun.position.lerpVectors(DAY.sun, EVENING.sun, amount);
    sun.color.lerpColors(DAY.sunColor, EVENING.sunColor, amount);
    sun.intensity = MathUtils.lerp(DAY.sunIntensity, EVENING.sunIntensity, amount);
    fill.color.lerpColors(DAY.sky, EVENING.sky, amount);
    fill.groundColor.lerpColors(DAY.ground, EVENING.ground, amount);
    fill.intensity = MathUtils.lerp(DAY.fill, EVENING.fill, amount);
    scene.environmentIntensity = MathUtils.lerp(0, 0.35, amount);
    const fog = scene.fog as Fog;
    fog.near = MathUtils.lerp(4000, 420, amount);
    fog.far = MathUtils.lerp(4001, 1500, amount);
  };
  wave.uCentre.value.copy(WAVE_CENTRE);

  const clayVersions = new Map<string, Material>();
  const toLayered = (source: MeshStandardMaterial, kind: keyof typeof LAYERS) => {
    const key = `${source.uuid}:${kind}`;
    if (!clayVersions.has(key)) {
      const material = toClay(source, LAYERS[kind]);
      // glTF blend materials skip depth writes, so the far side of a building drew over its near wall
      material.depthWrite = true;
      clayVersions.set(key, material);
    }
    return clayVersions.get(key)!;
  };
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}model/city.glb`);
  const buildings: Mesh[] = [];
  gltf.scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const ground = isGround(object);
    if (!ground) buildings.push(object);
    const source = object.material as MeshStandardMaterial;
    const kind = ground || SITE_MATERIALS.has(source.name) ? 'ground' : GLASS_MATERIALS.has(source.name) ? 'glass' : 'facade';
    object.material = toLayered(source, kind);
    object.castShadow = !ground;
    object.receiveShadow = true;
  });
  scene.add(gltf.scene);

  // a full-screen ink veil softens the first metres of the rise and dims the maquette under reduced motion
  const veilScene = new Scene();
  const veilCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const veil = new MeshBasicMaterial({ color: INK, transparent: true, depthTest: false, toneMapped: false });
  veilScene.add(new Mesh(new PlaneGeometry(2, 2), veil));

  let veilOpacity = 1;

  registerPass('complex', {
    layer: 'back',
    resize(width, height) {
      const aspect = width / height;
      const photoAspect = window.matchMedia(PORTRAIT_QUERY).matches ? PHOTO_ASPECT.portrait : PHOTO_ASPECT.landscape;
      // wider than the photo: cover crops top and bottom, so the vertical field narrows
      heroFov = coverFov(pose.fov, photoAspect, aspect);
      orbitFov = Math.max(heroFov, Math.min(MAX_ORBIT_FOV, MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(MIN_ORBIT_HFOV / 2)) / aspect))));
      flightFovs.splice(0, flightFovs.length, orbitFov, ...flightPoses.slice(1).map((item) => coverFov(item.fov, FILM_ASPECT, aspect)));
      camera.aspect = aspect;
      if (flightProgress > 0) setFlight(flightProgress);
      else setPath(pathProgress);
    },
    render(target) {
      target.shadowMap.enabled = true;
      target.shadowMap.type = PCFShadowMap;
      target.toneMapping = ACESFilmicToneMapping;
      target.render(scene, camera);
      if (veilOpacity > 0) {
        veil.opacity = veilOpacity;
        target.autoClear = false;
        target.render(veilScene, veilCamera);
        target.autoClear = true;
      }
    },
  });

  return {
    camera,
    /** meshes that can hide an annotation anchor */
    buildings,
    /** 0–1 across the orbit CAM-HERO → C */
    setOrbit: (progress: number) => setPath(progress * ORBIT_SHARE),
    /** 0–1 across C → CAM-MATERIAL: the wave, the windows and the evening */
    setMaterialise(progress: number) {
      // at 0 the orbit owns the camera; the wave and light still reset
      if (progress > 0 && flightProgress <= 0) setPath(ORBIT_SHARE + progress * (1 - ORBIT_SHARE));
      wave.uWave.value = WAVE_REACH * MathUtils.smoothstep(progress, 0.08, 0.85);
      wave.uLights.value = MathUtils.smoothstep(progress, 0.6, 0.95);
      setEvening(MathUtils.smoothstep(progress, 0.05, 0.75));
    },
    /** 0–1 across CAM-MATERIAL → roof → CAM-COURT-1 → 2 → 3 → CAM-LOBBY-ENTRY, one equal share per leg; at 0 the materials path owns the camera */
    setFlight(progress: number) {
      if (progress > 0) {
        setFlight(progress);
        // the window mask reads facade panels as panes at close range, so the lights go out on the drop into the courtyard
        wave.uLights.value = 1 - MathUtils.smoothstep(progress, 0.2, 0.34);
      } else if (flightProgress > 0) {
        flightProgress = 0;
        setPath(1);
        wave.uLights.value = 1;
      }
    },
    /** 0–1: the maquette rises from below the frame and settles at CAM-HERO; dim keeps a floor on the veil */
    setReveal(next: number, dim = 0) {
      const reveal = MathUtils.clamp(next, 0, 1);
      gltf.scene.position.y = -RISE * (1 - reveal) ** 2;
      wave.uCentre.value.y = WAVE_CENTRE.y + gltf.scene.position.y;
      veilOpacity = Math.max(1 - MathUtils.smoothstep(reveal, 0, 0.35), dim);
    },
  };
};
