/**
 * @file: scene.ts
 * @description: Camera rig scene: city model (clay/textured), sun + sky lighting, pen preview, pose control and offscreen shots
 * @dependencies: three, three/addons (GLTFLoader, MeshoptDecoder, OrbitControls, RoomEnvironment)
 * @created: 2026-12-12
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export type Vec3 = [number, number, number];
export interface Pose { position: Vec3; target: Vec3; fov: number }
export type MaterialMode = 'textured' | 'clay';
export interface Sun { azimuth: number; elevation: number }

const MODEL_URL = `${import.meta.env.BASE_URL}model/`;
const SUN_DISTANCE = 400;
const SHADOW_EXTENT = 240;
// Pen-file coordinates of the nib tip (pen units are centimetres).
const PEN_NIB_TIP = new THREE.Vector3(-5.253, 0.22, 0.732);
const PEN_PREVIEW_POSE: Pose = { position: [12, 16, 26], target: [1.5, 2, 1.5], fov: 30 };

const COLORS = {
  sunDay: new THREE.Color(1, 0.97, 0.92),
  sunGolden: new THREE.Color(1, 0.6, 0.3),
  skyDay: new THREE.Color(0xc9dcef),
  skyGolden: new THREE.Color(0xe9c39a),
  skyBlue: new THREE.Color(0x1c2b4d),
  hemiSkyDay: new THREE.Color(0xcfe1ff),
  hemiSkyBlue: new THREE.Color(0x3b4f86),
  hemiGround: new THREE.Color(0x4a3e34),
};

const toVec3 = (vector: THREE.Vector3): Vec3 =>
  [vector.x, vector.y, vector.z].map((value) => Math.round(value * 100) / 100) as Vec3;

const enableShadows = (root: THREE.Object3D) => {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
};

export const createRigScene = (canvas: HTMLCanvasElement) => {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 4000);
  const controls = new OrbitControls(camera, canvas);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const cityScene = new THREE.Scene();
  cityScene.environment = environment;
  const hemisphere = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, {
    left: -SHADOW_EXTENT, right: SHADOW_EXTENT, top: SHADOW_EXTENT, bottom: -SHADOW_EXTENT, near: 1, far: SUN_DISTANCE * 2,
  });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 3;
  cityScene.add(hemisphere, sun, sun.target);

  const penScene = new THREE.Scene();
  penScene.background = new THREE.Color(0xf5f3ee);
  penScene.environment = environment;
  const penSun = new THREE.DirectionalLight(0xffffff, 2.5);
  penSun.position.set(-6, 14, 8);
  penSun.castShadow = true;
  penSun.shadow.mapSize.set(2048, 2048);
  Object.assign(penSun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
  penSun.shadow.radius = 6;
  penSun.shadow.bias = -0.0005;
  const paper = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ color: 0xf5f3ee, roughness: 1 }),
  );
  paper.rotation.x = -Math.PI / 2;
  paper.receiveShadow = true;
  penScene.add(new THREE.HemisphereLight(0xffffff, 0xe8e2d6, 1.2), penSun, paper);

  const clayMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const originalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

  let activeScene: THREE.Scene = cityScene;
  let cityPose: Pose | null = null;
  let sunState: Sun = { azimuth: 220, elevation: 35 };

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  const getPose = (): Pose => ({
    position: toVec3(camera.position),
    target: toVec3(controls.target),
    fov: Math.round(camera.fov * 10) / 10,
  });

  const setPose = ({ position, target, fov }: Pose) => {
    camera.position.set(...position);
    controls.target.set(...target);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    controls.update();
  };

  /** Sun colour, sky and fill all follow elevation: noon white → golden hour → blue hour below ~0°. */
  const setSun = (next: Partial<Sun>) => {
    sunState = { ...sunState, ...next };
    const azimuth = THREE.MathUtils.degToRad(sunState.azimuth);
    const elevation = THREE.MathUtils.degToRad(sunState.elevation);
    sun.position.set(
      Math.sin(azimuth) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(azimuth) * Math.cos(elevation),
    ).multiplyScalar(SUN_DISTANCE);

    const daylight = THREE.MathUtils.smoothstep(sunState.elevation, -4, 6);
    const golden = 1 - THREE.MathUtils.smoothstep(sunState.elevation, 4, 35);
    sun.color.lerpColors(COLORS.sunDay, COLORS.sunGolden, golden);
    sun.intensity = 6 * daylight;
    hemisphere.color.lerpColors(COLORS.hemiSkyBlue, COLORS.hemiSkyDay, daylight);
    hemisphere.groundColor.copy(COLORS.hemiGround);
    hemisphere.intensity = THREE.MathUtils.lerp(0.6, 0.45, daylight);
    cityScene.environmentIntensity = THREE.MathUtils.lerp(0.2, 0.35, daylight);
    const sky = new THREE.Color().lerpColors(COLORS.skyDay, COLORS.skyGolden, golden);
    cityScene.background = new THREE.Color().lerpColors(COLORS.skyBlue, sky, daylight);
  };

  const setMode = (mode: MaterialMode) => {
    for (const [mesh, material] of originalMaterials) {
      mesh.material = mode === 'clay' ? clayMaterial : material;
    }
  };

  const loadCity = async () => {
    const gltf = await loader.loadAsync(`${MODEL_URL}city.glb`);
    gltf.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) originalMaterials.set(object, object.material);
    });
    enableShadows(gltf.scene);
    cityScene.add(gltf.scene);
    return gltf.scene;
  };

  /** Pen stands on the paper at a writing angle with its nib tip at the origin; the cap lies beside it. */
  const loadPen = async () => {
    const gltf = await loader.loadAsync(`${MODEL_URL}pen.glb`);
    enableShadows(gltf.scene);
    const cap = gltf.scene.getObjectByName('cap_1');
    const pen = new THREE.Group();
    gltf.scene.position.copy(PEN_NIB_TIP).negate();
    pen.add(gltf.scene);
    penScene.add(pen);

    if (cap) {
      penScene.updateMatrixWorld(true);
      penScene.attach(cap);
      cap.position.set(2, 0, 6);
      cap.updateMatrixWorld(true);
      cap.position.y -= new THREE.Box3().setFromObject(cap).min.y;
    }
    pen.rotation.set(0, THREE.MathUtils.degToRad(-25), THREE.MathUtils.degToRad(42), 'YXZ');
  };

  const setPenPreview = (enabled: boolean) => {
    if (enabled === (activeScene === penScene)) return;
    if (enabled) {
      cityPose = getPose();
      activeScene = penScene;
      setPose(PEN_PREVIEW_POSE);
    } else {
      activeScene = cityScene;
      if (cityPose) setPose(cityPose);
    }
  };

  const render = () => renderer.render(activeScene, camera);

  /** Renders one frame at an exact pixel size and reads it back before the canvas is presented. */
  const renderShot = (width: number, height: number): string => {
    const size = renderer.getSize(new THREE.Vector2());
    const pixelRatio = renderer.getPixelRatio();
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    render();
    const dataUrl = canvas.toDataURL('image/png');
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(size.x, size.y, false);
    resize();
    return dataUrl;
  };

  const start = () => {
    resize();
    window.addEventListener('resize', resize);
    renderer.setAnimationLoop(render);
  };

  setSun(sunState);

  return { getPose, setPose, setSun, getSun: () => sunState, setMode, setPenPreview, loadCity, loadPen, renderShot, start };
};

export type RigScene = ReturnType<typeof createRigScene>;
