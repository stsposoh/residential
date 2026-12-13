/**
 * @file: scene-complex.ts
 * @description: Complex pass: the city model as a white clay maquette on the ink ground, rising out of the dark into CAM-HERO (the hero photo's crop), orbiting CAM-ORBIT-A → B → C, materialising under an evening sun on the way to CAM-MATERIAL, then touring the streets and flying through the courtyard to CAM-LOBBY-ENTRY (the first frame of V1)
 * @dependencies: three, three/addons (GLTFLoader, MeshoptDecoder, RoomEnvironment), ./renderer, ./materials/clay, ../data/camera-rig.json, public/model/city.glb
 * @created: 2026-12-13
 */
import {
  ACESFilmicToneMapping,
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  EdgesGeometry,
  Fog,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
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
  Raycaster,
  Scene,
  Vector2,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import rig from '../data/camera-rig.json';
import { type ClayLayer, toClay, wave } from './materials/clay';
import { getRenderer, registerPass } from './renderer';
import { createFinale } from './scene-finale';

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
// the street tour after the materials: over the north wing into the park, east along it, south down the east lane to the
// south junction (the only street run with ≥ 15 m to the facades at mid-height), then up and round the courtyard on an
// arc that keeps it in view, dropping in to CAM-COURT-1
const TOUR: Pose[] = [
  { position: [-60, 110, -150], target: [40, 20, -60], fov: 50 },
  { position: [10, 55, -92], target: [100, 25, -86], fov: 50 },
  { position: [44, 36, -86], target: [130, 25, -70], fov: 50 },
  { position: [96, 32, -90], target: [140, 25, -30], fov: 50 },
  { position: [134, 30, -60], target: [110, 25, 10], fov: 50 },
  { position: [112, 30, -16], target: [50, 22, 40], fov: 50 },
  { position: [64, 28, 20], target: [20, 22, 80], fov: 50 },
  { position: [36, 28, 58], target: [-10, 35, 90], fov: 50 },
  { position: [18, 40, 82], target: [-40, 20, 40], fov: 50 },
  { position: [-5, 88, 60], target: [-50, 0, 10], fov: 50 },
  { position: [-15, 95, -35], target: [-50, 0, 10], fov: 50 },
  { position: [-72, 50, -28], target: [-45, 3, 25], fov: 50 },
];
// share of the section flown on the tour, at an even speed; the courtyard legs split the rest equally, one per stop
const TOUR_SHARE = 0.55;
/** flight progress at each courtyard pose (the chapter stops), from the curve layout above */
export const FLIGHT_STOPS = COURT_KEYS.map((_, index) => {
  const span = TOUR.length + COURT_KEYS.length;
  const tourEnd = TOUR.length / span;
  return TOUR_SHARE + ((TOUR.length + 1 + index) / span - tourEnd) / (1 - tourEnd) * (1 - TOUR_SHARE);
});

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
// moonlight from behind CAM-NIGHT; the windows carry the scene
const NIGHT = { sun: new Vector3(520, 260, 80), sunColor: new Color(0x9fb2e0), sunIntensity: 0.6, sky: new Color(0x1d2742), ground: new Color(0x0e0c0b), fill: 0.4 };

// Foundry Tower, the one CAM-NIGHT faces: 28 floors of 3.3 m over its footprint
const TOWER = { min: new Vector3(167.3, 0, -87.5), max: new Vector3(187.7, 92.4, -10.6), floors: 28 };
const BAND = 0xb89b5e;
// on wide screens the tower sits left of centre, clear of the residences panel
const NIGHT_SHIFT = 0.16;
// narrow screens widen to this horizontal field so the whole face stays in frame
const NIGHT_MIN_HFOV = 34;
// the amenities at dusk: the night windows thin out to this share and the haze pulls back past the site
const TOP_WINDOWS = 0.35;
const TOP_LIGHTS = 0.3;
const TOP_FOG = { near: 900, far: 2600 };
// a high warm sun over the roofs from the west, so the top view reads as dusk rather than night
const DUSK = { sun: new Vector3(-420, 300, -120), sunColor: new Color(0xffa860), sunIntensity: 1.3, sky: new Color(0x55639a), ground: new Color(0x2a2420), fill: 0.9 };
// on wide screens the quarter sits right of centre, clear of the heading and the card
const TOP_SHIFT = -0.16;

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

  const flightPoses: Pose[] = [rig.poses['CAM-MATERIAL'], ...TOUR, ...COURT_KEYS.map((key) => rig.poses[key])];
  const flightPath = new CatmullRomCurve3(flightPoses.map((item) => new Vector3().fromArray(item.position)), false, 'centripetal');
  const flightTargets = new CatmullRomCurve3(flightPoses.map((item) => new Vector3().fromArray(item.target)), false, 'centripetal');
  // CAM-MATERIAL keeps the orbit's field; the courtyard poses use the film's cover rule
  const flightFovs = flightPoses.map((item) => item.fov);
  let flightProgress = 0;

  // curve parameter → distance along the tour, so scroll maps to an even speed there
  const span = flightPoses.length - 1;
  const tourEnd = TOUR.length / span;
  const tourLengths = [0];
  const sample = new Vector3();
  const last = flightPath.getPoint(0);
  for (let step = 1; step <= 600; step += 1) {
    flightPath.getPoint((step / 600) * tourEnd, sample);
    tourLengths.push(tourLengths[step - 1] + sample.distanceTo(last));
    last.copy(sample);
  }
  const toCurve = (progress: number) => {
    if (progress >= TOUR_SHARE) return tourEnd + ((progress - TOUR_SHARE) / (1 - TOUR_SHARE)) * (1 - tourEnd);
    const distance = (progress / TOUR_SHARE) * tourLengths[600];
    let low = 0;
    let high = 600;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (tourLengths[mid] < distance) low = mid;
      else high = mid;
    }
    const part = (distance - tourLengths[low]) / Math.max(tourLengths[high] - tourLengths[low], 1e-6);
    return ((low + part) / 600) * tourEnd;
  };

  const setFlight = (progress: number) => {
    flightProgress = MathUtils.clamp(progress, 0, 1);
    const t = toCurve(flightProgress);
    const segment = Math.min(Math.floor(t * span), span - 1);
    const local = MathUtils.smoothstep(t * span - segment, 0, 1);
    camera.fov = MathUtils.lerp(flightFovs[segment], flightFovs[segment + 1], local);
    camera.updateProjectionMatrix();
    flightPath.getPoint(t, camera.position);
    flightTargets.getPoint(t, target);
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
  wave.uTowerMin.value.copy(TOWER.min).addScalar(-0.5);
  wave.uTowerMax.value.copy(TOWER.max).addScalar(0.5);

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
  // the finale draws its own copy at CAM-HERO, cloned before the rise moves the original
  const finale = createFinale(gltf.scene.clone(), pose, (aspect) =>
    coverFov(pose.fov, window.matchMedia(PORTRAIT_QUERY).matches ? PHOTO_ASPECT.portrait : PHOTO_ASPECT.landscape, aspect),
  );
  scene.add(gltf.scene);

  let night = false;
  let nightWindows = 0;
  let topProgress = 0;
  let materialise = 0;
  // invisible per-floor volumes for picking, and brass bands that show the hovered and the chosen floor through
  // whatever stands in front of the tower
  const floorHeight = (TOWER.max.y - TOWER.min.y) / TOWER.floors;
  const footprint = new Vector3().subVectors(TOWER.max, TOWER.min);
  const towerCentre = new Vector3().addVectors(TOWER.min, TOWER.max).multiplyScalar(0.5);
  const floorVolumes = new Group();
  const volumeGeometry = new BoxGeometry(footprint.x, floorHeight, footprint.z);
  const volumeMaterial = new MeshBasicMaterial({ visible: false });
  for (let floor = 1; floor <= TOWER.floors; floor += 1) {
    const volume = new Mesh(volumeGeometry, volumeMaterial);
    volume.position.set(towerCentre.x, TOWER.min.y + (floor - 0.5) * floorHeight, towerCentre.z);
    volume.userData.floor = floor;
    floorVolumes.add(volume);
  }
  floorVolumes.updateMatrixWorld(true);
  const bandGeometry = new BoxGeometry(footprint.x + 0.8, floorHeight - 0.3, footprint.z + 0.8);
  const makeBand = (opacity: number) => {
    const band = new Mesh(bandGeometry, new MeshBasicMaterial({ color: BAND, transparent: true, opacity, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    const edges = new LineSegments(new EdgesGeometry(bandGeometry), new LineBasicMaterial({ color: 0xe2c78a, transparent: true, opacity: Math.min(1, opacity * 3), depthTest: false, fog: false, toneMapped: false }));
    band.renderOrder = 10;
    edges.renderOrder = 11;
    band.add(edges);
    band.visible = false;
    scene.add(band);
    return band;
  };
  const hoverBand = makeBand(0.12);
  const chosenBand = makeBand(0.32);
  // the bands only show in the night scene; the floors are kept for when it comes on
  const bandFloors = { hover: null as number | null, chosen: null as number | null };
  const placeBand = (band: Mesh, floor: number | null) => {
    band.visible = night && topProgress === 0 && floor !== null;
    if (floor !== null) band.position.set(towerCentre.x, TOWER.min.y + (floor - 0.5) * floorHeight, towerCentre.z);
  };
  const placeBands = () => {
    placeBand(hoverBand, bandFloors.hover === bandFloors.chosen ? null : bandFloors.hover);
    placeBand(chosenBand, bandFloors.chosen);
  };
  const raycaster = new Raycaster();
  const pointer = new Vector2();

  const setNightLight = (amount: number) => {
    sun.position.lerpVectors(EVENING.sun, NIGHT.sun, amount);
    sun.color.lerpColors(EVENING.sunColor, NIGHT.sunColor, amount);
    sun.intensity = MathUtils.lerp(EVENING.sunIntensity, NIGHT.sunIntensity, amount);
    fill.color.lerpColors(EVENING.sky, NIGHT.sky, amount);
    fill.groundColor.lerpColors(EVENING.ground, NIGHT.ground, amount);
    fill.intensity = MathUtils.lerp(EVENING.fill, NIGHT.fill, amount);
    scene.environmentIntensity = MathUtils.lerp(0.35, 0.12, amount);
  };

  const nightPose = rig.poses['CAM-NIGHT'];
  const topPose = rig.poses['CAM-TOP'];
  const viewport = { width: 1, height: 1 };
  const topTarget = new Vector3();
  // CAM-NIGHT, or on the way up to CAM-TOP: the camera rises off the tower and turns down onto the quarter
  const setNightCamera = () => {
    const aspect = viewport.width / viewport.height;
    const up = MathUtils.smoothstep(topProgress, 0, 1);
    camera.position.fromArray(nightPose.position).lerp(sample.fromArray(topPose.position), up);
    target.fromArray(nightPose.target).lerp(topTarget.fromArray(topPose.target), up);
    const nightFov = Math.max(nightPose.fov, MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(NIGHT_MIN_HFOV / 2)) / aspect)));
    camera.fov = MathUtils.lerp(nightFov, topPose.fov, up);
    const shift = aspect > 1.2 ? MathUtils.lerp(NIGHT_SHIFT, TOP_SHIFT, up) : 0;
    if (shift !== 0) camera.setViewOffset(viewport.width, viewport.height, viewport.width * shift, 0, viewport.width, viewport.height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };

  // a full-screen ink veil softens the first metres of the rise and dims the maquette under reduced motion
  const veilScene = new Scene();
  const veilCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const veil = new MeshBasicMaterial({ color: INK, transparent: true, depthTest: false, toneMapped: false });
  veilScene.add(new Mesh(new PlaneGeometry(2, 2), veil));

  let veilOpacity = 1;

  const applyMaterialise = () => {
    wave.uWave.value = WAVE_REACH * MathUtils.smoothstep(materialise, 0.08, 0.85);
    wave.uLights.value = MathUtils.smoothstep(materialise, 0.6, 0.95);
    setEvening(MathUtils.smoothstep(materialise, 0.05, 0.75));
  };

  const setResidences = (active: boolean) => {
    if (active === night) return;
    night = active;
    if (active) {
      wave.uWave.value = WAVE_REACH;
      wave.uLights.value = 1;
      setEvening(1);
      setNightLight(1);
      setNightCamera();
      placeBands();
      return;
    }
    wave.uNight.value = 0;
    nightWindows = 0;
    topProgress = 0;
    applyMaterialise();
    placeBands();
    camera.clearViewOffset();
    if (flightProgress > 0) {
      setFlight(flightProgress);
      wave.uLights.value = 1 - MathUtils.smoothstep(flightProgress, 0.03, 0.12);
    } else setPath(pathProgress);
  };

  registerPass('complex', {
    layer: 'back',
    resize(width, height) {
      const aspect = width / height;
      const photoAspect = window.matchMedia(PORTRAIT_QUERY).matches ? PHOTO_ASPECT.portrait : PHOTO_ASPECT.landscape;
      // wider than the photo: cover crops top and bottom, so the vertical field narrows
      heroFov = coverFov(pose.fov, photoAspect, aspect);
      orbitFov = Math.max(heroFov, Math.min(MAX_ORBIT_FOV, MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(MIN_ORBIT_HFOV / 2)) / aspect))));
      // the tour keeps the orbit's wider field on narrow screens; the courtyard poses narrow to the film's crop
      const tourFovs = TOUR.map((item) => Math.max(coverFov(item.fov, FILM_ASPECT, aspect), orbitFov));
      const courtFovs = flightPoses.slice(1 + TOUR.length).map((item) => coverFov(item.fov, FILM_ASPECT, aspect));
      flightFovs.splice(0, flightFovs.length, orbitFov, ...tourFovs, ...courtFovs);
      camera.aspect = aspect;
      viewport.width = width;
      viewport.height = height;
      if (night) setNightCamera();
      else if (flightProgress > 0) setFlight(flightProgress);
      else setPath(pathProgress);
    },
    render(target) {
      target.shadowMap.enabled = true;
      target.shadowMap.type = PCFShadowMap;
      target.toneMapping = ACESFilmicToneMapping;
      veil.opacity = veilOpacity;
      // fully under the ink (narrow screens keep it over the residences), the city is not drawn at all
      if (veilOpacity >= 1) {
        target.render(veilScene, veilCamera);
        return;
      }
      target.render(scene, camera);
      if (veilOpacity > 0) {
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
      materialise = progress;
      // at 0 the orbit owns the camera; the wave and light still reset
      if (progress > 0 && flightProgress <= 0) setPath(ORBIT_SHARE + progress * (1 - ORBIT_SHARE));
      // the residences hold their own night until they hand the scene back
      if (!night) applyMaterialise();
    },
    /** 0–1 across CAM-MATERIAL → the street tour → CAM-COURT-1 → 2 → 3 → CAM-LOBBY-ENTRY; at 0 the materials path owns the camera */
    setFlight(progress: number) {
      if (progress > 0) {
        setFlight(progress);
        // the window mask reads facade panels as panes at close range, so the lights go out as the camera comes down to the streets
        wave.uLights.value = 1 - MathUtils.smoothstep(progress, 0.03, 0.12);
      } else if (flightProgress > 0) {
        flightProgress = 0;
        setPath(1);
        wave.uLights.value = 1;
      }
    },
    /** the residences: CAM-NIGHT on Foundry Tower, fully materialised, moonlit; off hands the camera back to the flight */
    setResidences,
    /** 0–1: the extra night windows come on, staggered */
    setNightWindows(amount: number) {
      nightWindows = amount;
      wave.uNight.value = nightWindows * MathUtils.lerp(1, TOP_WINDOWS, topProgress);
    },
    /** 0–1: from the night tower up to CAM-TOP over the quarter at dusk; the residences scene comes on first if it is off */
    setTop(progress: number) {
      const next = MathUtils.clamp(progress, 0, 1);
      if (next > 0 && !night) setResidences(true);
      if (!night || next === topProgress) return;
      topProgress = next;
      const dusk = MathUtils.smoothstep(topProgress, 0.2, 1);
      setNightLight(1);
      sun.position.lerp(DUSK.sun, dusk);
      sun.color.lerp(DUSK.sunColor, dusk);
      sun.intensity = MathUtils.lerp(NIGHT.sunIntensity, DUSK.sunIntensity, dusk);
      fill.color.lerp(DUSK.sky, dusk);
      fill.groundColor.lerp(DUSK.ground, dusk);
      fill.intensity = MathUtils.lerp(NIGHT.fill, DUSK.fill, dusk);
      wave.uLights.value = MathUtils.lerp(1, TOP_LIGHTS, dusk);
      const fog = scene.fog as Fog;
      fog.near = MathUtils.lerp(420, TOP_FOG.near, dusk);
      fog.far = MathUtils.lerp(1500, TOP_FOG.far, dusk);
      wave.uNight.value = nightWindows * MathUtils.lerp(1, TOP_WINDOWS, topProgress);
      setNightCamera();
      placeBands();
    },
    setFloors(hover: number | null, chosen: number | null) {
      bandFloors.hover = hover;
      bandFloors.chosen = chosen;
      placeBands();
    },
    /** the tower floor under a viewport point, while the residences are on */
    pickFloor(clientX: number, clientY: number): number | null {
      if (!night || topProgress > 0) return null;
      pointer.set((clientX / viewport.width) * 2 - 1, -(clientY / viewport.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const [hit] = raycaster.intersectObjects(floorVolumes.children, false);
      return hit ? (hit.object.userData.floor as number) : null;
    },
    /** 0–1: the finale's white maquette dissolves into its sketch lines */
    setFinale: finale.setDissolve,
    /** 0–1: the maquette rises from below the frame and settles at CAM-HERO; dim keeps a floor on the veil */
    setReveal(next: number, dim = 0) {
      const reveal = MathUtils.clamp(next, 0, 1);
      gltf.scene.position.y = -RISE * (1 - reveal) ** 2;
      wave.uCentre.value.y = WAVE_CENTRE.y + gltf.scene.position.y;
      veilOpacity = Math.max(1 - MathUtils.smoothstep(reveal, 0, 0.35), dim);
    },
  };
};
