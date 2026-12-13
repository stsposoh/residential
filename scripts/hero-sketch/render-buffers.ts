/**
 * @file: render-buffers.ts
 * @description: Dev-only: renders view-space normal, linear depth and mesh-id buffers of city.glb at CAM-HERO for the hero sketch tracer
 * @dependencies: three, three/addons (GLTFLoader, MeshoptDecoder), src/data/camera-rig.json; loaded through the Vite dev server by run.mjs
 * @created: 2026-12-13
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import rig from '../../src/data/camera-rig.json';

const DEPTH_RANGE = 1000;

const depthMaterial = new THREE.ShaderMaterial({
  vertexShader: `
    varying float vDepth;
    void main() {
      vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
      vDepth = -viewPosition.z;
      gl_Position = projectionMatrix * viewPosition;
    }`,
  // 16-bit linear depth split over R (high byte) and G (low byte)
  fragmentShader: `
    varying float vDepth;
    void main() {
      float d = clamp(vDepth / ${DEPTH_RANGE.toFixed(1)}, 0.0, 1.0) * 65535.0;
      float high = floor(d / 256.0);
      gl_FragColor = vec4(high / 255.0, (d - high * 256.0) / 255.0, 0.0, 1.0);
    }`,
  side: THREE.DoubleSide,
});

export const renderBuffers = async (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);
  // raw buffers: no sRGB encoding, so ids and normals read back byte-exact
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/model/city.glb');
  const scene = new THREE.Scene();
  scene.add(gltf.scene);

  const pose = rig.poses['CAM-HERO'];
  const camera = new THREE.PerspectiveCamera(pose.fov, width / height, 0.5, 4000);
  camera.position.set(...(pose.position as [number, number, number]));
  camera.lookAt(...(pose.target as [number, number, number]));
  camera.updateMatrixWorld();

  const meshes: THREE.Mesh[] = [];
  gltf.scene.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });

  const shot = (assign: (mesh: THREE.Mesh, index: number) => void) => {
    meshes.forEach(assign);
    renderer.render(scene, camera);
    return canvas.toDataURL('image/png');
  };

  const normalMaterial = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  const normal = shot((mesh) => (mesh.material = normalMaterial));
  const depth = shot((mesh) => (mesh.material = depthMaterial));
  const id = shot((mesh, index) => {
    mesh.material = new THREE.MeshBasicMaterial({ color: new THREE.Color().setHex(((index + 1) * 0x9e3779) & 0xffffff, THREE.LinearSRGBColorSpace), side: THREE.DoubleSide });
  });

  renderer.dispose();
  return { normal, depth, id, depthRange: DEPTH_RANGE, meshes: meshes.map((mesh) => mesh.name) };
};
