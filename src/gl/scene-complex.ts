/**
 * @file: scene-complex.ts
 * @description: Complex pass: the city model as a white clay maquette on the ink ground, fading up from black at CAM-HERO (the hero photo's crop), then orbiting CAM-ORBIT-A → B → C
 * @dependencies: three, three/addons (GLTFLoader, MeshoptDecoder), ./renderer, ../data/camera-rig.json, public/model/city.glb
 * @created: 2026-12-13
 */
import {
  ACESFilmicToneMapping,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import rig from '../data/camera-rig.json';
import { registerPass } from './renderer';

const INK = 0x0b0c0f;
const GROUND_NODES = new Set(['terrain', 'roads', 'borders', 'markup']);
const SHADOW_EXTENT = 240;
// the hero photos were rendered at 16:9 and 9:16; the camera reproduces their cover crop
const PHOTO_ASPECT = { landscape: 16 / 9, portrait: 9 / 16 };
// must match the <source media> of the hero picture
const PORTRAIT_QUERY = '(orientation: portrait) and (max-width: 767px)';

const ORBIT_CENTRE = new Vector3(0, 25, 0);
// the orbit keeps at least this horizontal field (degrees), within a vertical cap
const MIN_ORBIT_HFOV = 56;
const MAX_ORBIT_FOV = 72;
const ORBIT_KEYS = ['CAM-HERO', 'CAM-ORBIT-A', 'CAM-ORBIT-B', 'CAM-ORBIT-C'] as const;

type Pose = { position: number[]; target: number[]; fov: number };

// positions run as (azimuth, height, horizontal radius) about the centre, so the spline swings around the model instead of cutting through it
const toOrbit = ([x, y, z]: number[]) => {
  const dx = x - ORBIT_CENTRE.x;
  const dz = z - ORBIT_CENTRE.z;
  return new Vector3(Math.atan2(dx, dz), y, Math.hypot(dx, dz));
};

const isGround = (object: Object3D) => {
  for (let node: Object3D | null = object; node; node = node.parent) {
    if (GROUND_NODES.has(node.name)) return true;
  }
  return false;
};

export const createComplexScene = async () => {
  const scene = new Scene();
  scene.background = new Color(INK);

  const poses: Pose[] = ORBIT_KEYS.map((key) => rig.poses[key]);
  const pose = poses[0];
  const orbitPath = new CatmullRomCurve3(poses.map((item) => toOrbit(item.position)));
  const targetPath = new CatmullRomCurve3(poses.map((item) => new Vector3().fromArray(item.target)));
  const camera = new PerspectiveCamera(pose.fov, 1, 1, 4000);
  const orbit = new Vector3();
  const target = new Vector3();

  let heroFov = pose.fov;
  let orbitFov = pose.fov;
  let orbitProgress = 0;

  const setOrbit = (progress: number) => {
    orbitProgress = progress;
    // narrow screens open up to a wider field once the camera leaves the hero pose
    camera.fov = MathUtils.lerp(heroFov, orbitFov, MathUtils.smoothstep(progress, 0, 0.3));
    camera.updateProjectionMatrix();
    orbitPath.getPoint(MathUtils.clamp(progress, 0, 1), orbit);
    targetPath.getPoint(MathUtils.clamp(progress, 0, 1), target);
    camera.position.set(ORBIT_CENTRE.x + Math.sin(orbit.x) * orbit.z, orbit.y, ORBIT_CENTRE.z + Math.cos(orbit.x) * orbit.z);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };
  setOrbit(0);

  // low warm key from camera-left so the facades facing the viewer read as white clay; cool sky fill
  const sun = new DirectionalLight(0xfff4e6, 2.6);
  sun.position.set(-120, 240, 330);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -SHADOW_EXTENT, right: SHADOW_EXTENT, top: SHADOW_EXTENT, bottom: -SHADOW_EXTENT, near: 1, far: 900 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target, new HemisphereLight(0xe4e9f2, 0x4a443c, 1.6));

  const clay = new MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.9 });
  const groundClay = new MeshStandardMaterial({ color: 0xc9c3b8, roughness: 1 });
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}model/city.glb`);
  const buildings: Mesh[] = [];
  gltf.scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const ground = isGround(object);
    if (!ground) buildings.push(object);
    object.material = ground ? groundClay : clay;
    object.castShadow = !ground;
    object.receiveShadow = true;
  });
  scene.add(gltf.scene);

  // fade from black as a full-screen ink veil over the frame
  const veilScene = new Scene();
  const veilCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const veil = new MeshBasicMaterial({ color: INK, transparent: true, depthTest: false, toneMapped: false });
  veilScene.add(new Mesh(new PlaneGeometry(2, 2), veil));

  let reveal = 0;

  registerPass('complex', {
    layer: 'back',
    resize(width, height) {
      const aspect = width / height;
      const photoAspect = window.matchMedia(PORTRAIT_QUERY).matches ? PHOTO_ASPECT.portrait : PHOTO_ASPECT.landscape;
      // wider than the photo: cover crops top and bottom, so the vertical field narrows
      const halfTan = Math.tan(MathUtils.degToRad(pose.fov / 2)) * Math.min(1, photoAspect / aspect);
      heroFov = MathUtils.radToDeg(2 * Math.atan(halfTan));
      orbitFov = Math.max(heroFov, Math.min(MAX_ORBIT_FOV, MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(MIN_ORBIT_HFOV / 2)) / aspect))));
      camera.aspect = aspect;
      setOrbit(orbitProgress);
    },
    render(target) {
      target.shadowMap.enabled = true;
      target.shadowMap.type = PCFShadowMap;
      target.toneMapping = ACESFilmicToneMapping;
      target.render(scene, camera);
      if (reveal < 1) {
        veil.opacity = 1 - reveal;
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
    setOrbit,
    setReveal(next: number) {
      reveal = MathUtils.clamp(next, 0, 1);
    },
  };
};
