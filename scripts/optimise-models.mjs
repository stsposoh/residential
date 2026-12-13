/**
 * @file: optimise-models.mjs
 * @description: Builds public/model/city.glb and pen.glb from the Sketchfab sources in assets-src/model/
 * @dependencies: @gltf-transform/core, @gltf-transform/extensions, @gltf-transform/functions, meshoptimizer, sharp
 * @created: 2026-12-12
 */
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, getBounds, meshopt, prune, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = resolve(import.meta.dirname, '..');
const SRC = resolve(ROOT, 'assets-src/model');
const OUT = resolve(ROOT, 'public/model');

const CITY_SRC = resolve(SRC, 'modern_city_block.glb');
const PEN_SRC = resolve(SRC, 'Ручка/pelikan_m200_fountain_pen_with_golden_nib.glb');

// Source units are centimetres (node scale 100 on top of a metre-modelled FBX).
const CITY_SCALE = 0.01;
// Flat quads showing each material's texture, placed off to the side of the block.
const CITY_SWATCH_NODE = 'Plane.061';
const CITY_BUILDINGS = [
  'Plane.057', 'Plane.056', 'Cube.009', 'Cube', 'Plane.001',
  'Plane.036', 'Cube.192', 'Plane.048', 'Cube.002',
];

const PEN_LACQUER = {
  materials: ['plastic-glossy-gold', 'plastic-glossy-white'],
  // #0b0b0c in linear space
  baseColor: [0.00335, 0.00335, 0.00368, 1],
  roughness: 0.15,
  metallic: 0,
};

const TEXTURE_LIMIT = [1024, 1024];

const createIO = async () => {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
};

const findNode = (document, name) => {
  const node = document.getRoot().listNodes().find((candidate) => candidate.getName() === name);
  if (!node) throw new Error(`Node "${name}" not found`);
  return node;
};

const sharedTransforms = (dedupTypes) => [
  dedup(dedupTypes ? { propertyTypes: dedupTypes } : {}),
  prune({ keepAttributes: false, keepLeaves: false }),
  weld(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: TEXTURE_LIMIT }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
];

/** Wraps the scene in a node that converts to metres and puts the building cluster centre at x/z = 0. */
const normaliseCity = (document) => {
  const scene = document.getRoot().getDefaultScene();
  const buildingBounds = CITY_BUILDINGS.map((name) => getBounds(findNode(document, name)));
  const centerX = (Math.min(...buildingBounds.map((b) => b.min[0])) + Math.max(...buildingBounds.map((b) => b.max[0]))) / 2;
  const centerZ = (Math.min(...buildingBounds.map((b) => b.min[2])) + Math.max(...buildingBounds.map((b) => b.max[2]))) / 2;

  const wrapper = document.createNode('City')
    .setScale([CITY_SCALE, CITY_SCALE, CITY_SCALE])
    .setTranslation([-centerX * CITY_SCALE, 0, -centerZ * CITY_SCALE]);
  for (const child of scene.listChildren()) {
    scene.removeChild(child);
    wrapper.addChild(child);
  }
  scene.addChild(wrapper);
  return { centerX, centerZ };
};

const buildCity = async (io) => {
  const document = await io.read(CITY_SRC);
  findNode(document, CITY_SWATCH_NODE).dispose();
  const center = normaliseCity(document);
  await document.transform(...sharedTransforms());
  await io.write(resolve(OUT, 'city.glb'), document);
  return center;
};

const buildPen = async (io) => {
  const document = await io.read(PEN_SRC);
  for (const material of document.getRoot().listMaterials()) {
    if (!PEN_LACQUER.materials.includes(material.getName())) continue;
    material
      .setBaseColorFactor(PEN_LACQUER.baseColor)
      .setRoughnessFactor(PEN_LACQUER.roughness)
      .setMetallicFactor(PEN_LACQUER.metallic);
  }
  // Materials are excluded from dedup so the recoloured barrel and cap keep their own names.
  await document.transform(...sharedTransforms([PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE]));
  await io.write(resolve(OUT, 'pen.glb'), document);
};

await mkdir(OUT, { recursive: true });
const io = await createIO();
const center = await buildCity(io);
await buildPen(io);
console.log('city centre offset (source units):', center);
