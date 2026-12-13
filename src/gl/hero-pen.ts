/**
 * @file: hero-pen.ts
 * @description: Hero pass: the ripple that develops P1, the ink flood that covers it on scroll, and the black-lacquer fountain pen whose nib tip sits on a given screen point, with a soft shadow on the paper
 * @dependencies: three, three/addons (GLTFLoader, MeshoptDecoder, RoomEnvironment), ./renderer, public/model/pen.glb
 * @created: 2026-12-13
 */
import {
  ACESFilmicToneMapping,
  DirectionalLight,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createInkFlood } from './fx/ink';
import { createRipple } from './fx/ripple';
import { registerPass } from './renderer';

export interface PenState {
  /** nib tip in client (CSS) pixels */
  x: number;
  y: number;
  /** path direction in radians, screen space (y down) */
  angle: number;
  /** 0 on the paper, 1 lifted */
  lift: number;
  visible: boolean;
}

// pen-file coordinates of the nib tip (units are centimetres, the barrel runs along +x)
const NIB_TIP = new Vector3(-5.253, 0.22, 0.732);
const FOV = 30;
const LIFT_PX = 26;
const YAW_FOLLOW = 0.35;
const LIGHT_OFFSET = new Vector3(-260, 420, 900);

export const createHeroPen = async (renderer: WebGLRenderer) => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 10, 10000);

  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const sun = new DirectionalLight(0xffffff, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 10, far: 3000 });
  sun.shadow.radius = 8;
  sun.shadow.bias = -0.0004;
  scene.add(new HemisphereLight(0xffffff, 0xe8e2d6, 1.1), sun, sun.target);

  const paper = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ opacity: 0.16 }));
  paper.receiveShadow = true;
  scene.add(paper);

  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}model/pen.glb`);
  gltf.scene.getObjectByName('cap_1')?.removeFromParent();
  gltf.scene.position.copy(NIB_TIP).negate();
  gltf.scene.traverse((object: Object3D) => {
    if (object instanceof Mesh) object.castShadow = true;
  });

  // writing pose from the camera rig (y-up paper), turned so the paper is the screen plane (z towards the viewer)
  const pose = new Group();
  pose.add(gltf.scene);
  pose.rotation.set(0, MathUtils.degToRad(-25), MathUtils.degToRad(42), 'YXZ');
  const upright = new Group();
  upright.rotation.x = Math.PI / 2;
  upright.add(pose);
  const pen = new Group();
  pen.add(upright);
  pen.visible = false;
  scene.add(pen);

  let width = 1;
  let height = 1;
  let yaw = 0;
  const state: PenState = { x: 0, y: 0, angle: 0, lift: 1, visible: false };

  const ripple = createRipple();
  const ink = createInkFlood();

  const resize = (nextWidth: number, nextHeight: number) => {
    ripple.resize(nextWidth, nextHeight);
    ink.resize(nextWidth, nextHeight);
    width = nextWidth;
    height = nextHeight;
    camera.aspect = width / height;
    camera.position.set(0, 0, height / 2 / Math.tan(MathUtils.degToRad(FOV / 2)));
    camera.updateProjectionMatrix();
    paper.scale.set(width * 2, height * 2, 1);
    pen.scale.setScalar(MathUtils.clamp(Math.min(width, height) * 0.03, 14, 30));
  };

  let wasIdle = false;

  registerPass('hero', {
    layer: 'front',
    resize,
    render(target, time) {
      pen.visible = state.visible;
      if (state.visible) {
        const x = state.x - width / 2;
        const y = height / 2 - state.y;
        const targetYaw = -state.angle * YAW_FOLLOW;
        yaw += (targetYaw - yaw) * 0.12;
        pen.position.set(x, y, state.lift * LIFT_PX);
        upright.rotation.y = yaw;
        sun.target.position.set(x, y, 0);
        sun.position.copy(sun.target.position).add(LIGHT_OFFSET);
      }
      // nothing to draw after the intro until the flood starts: clear once, then idle
      const idle = !state.visible && !ripple.state.visible && ink.state.progress <= 0;
      if (idle && wasIdle) return;
      wasIdle = idle;
      target.setClearColor(0x000000, 0);
      if (idle) {
        target.clear();
        return;
      }
      target.shadowMap.enabled = true;
      target.shadowMap.type = PCFShadowMap;
      target.toneMapping = ACESFilmicToneMapping;
      target.clear();
      target.autoClear = false;
      if (ripple.state.visible) ripple.render(target, time);
      target.render(scene, camera);
      ink.render(target, time);
      target.autoClear = true;
    },
  });

  return {
    setState(next: Partial<PenState>) {
      Object.assign(state, next);
    },
    ripple,
    ink,
  };
};
