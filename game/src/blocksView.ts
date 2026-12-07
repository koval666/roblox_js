import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import {
  blockBuildings, blockGround, blockShelters,
  cafeSeats, cafeTables, fuelPumps, goalFrames, parkingLayout, shelterParts, type BlockGround,
} from './blocks';
import { publicFacade } from './facades';
import { motelGround, motelId, motelPaint, motelStairs, motelUmbrellas, motelUpper } from './motel';
import { geometry } from './parkView';
import { buildPlane } from './planeView';
import { buildLabels } from './labelsView';
import { localBox, type WallBox } from './structures';

const groundColors: Record<BlockGround['style'], string> = {
  paving: '#8E9BA5', parking: '#626D7A', drive: '#788590', field: '#80A75B', court: '#495969',
  paddock: '#B9A46D', helipad: '#485661', deck: '#A6896E',
};

const detailedGroundLabels = new Set([
  'town-jetts-terrace', 'town-rotten-robbie', 'town-school-field',
  'airport-apron', 'stables-paddock', 'rise-courts', 'shore-pier',
]);

export function buildBlocks(scene: Scene) {
  const unit = CreateBox('block-unit', { size: 1 }, scene);
  unit.setEnabled(false);
  const materials = new Map<string, StandardMaterial>();
  const batches = new Map<StandardMaterial, Mesh[]>();

  function material(color: string) {
    let cached = materials.get(color);
    if (!cached) {
      cached = new StandardMaterial(`block-${color}`, scene);
      cached.diffuseColor = Color3.FromHexString(color);
      cached.specularColor = Color3.Black();
      materials.set(color, cached);
    }
    return cached;
  }

  function solid(name: string, pose: WallBox, color: string, merge = true) {
    const mesh = unit.clone(name);
    if (!mesh) return;
    mesh.setEnabled(true);
    mesh.position.set(pose.x, pose.y + pose.height / 2, pose.z);
    mesh.scaling.set(pose.width, pose.height, pose.depth);
    mesh.rotation.y = pose.yaw;
    mesh.isPickable = false;
    const paint = material(color);
    mesh.material = paint;
    if (merge) {
      const batch = batches.get(paint) ?? [];
      batch.push(mesh);
      batches.set(paint, batch);
    } else {
      mesh.freezeWorldMatrix();
    }
  }

  const labels: (WallBox & { label: string; background?: string; doubleSided?: boolean })[] = [];
  const motelSurfaces = geometry();

  for (const building of blockBuildings) {
    const { id, height } = building;
    const { wallColor, roofColor, details, signs } = publicFacade(building);
    for (const wall of building.walls) {
      const roof = wall.y === height;
      if (id === motelId && !roof) motelSurfaces.box(wall, wallColor);
      else solid(roof ? id : `${id}-shell`, wall, roof ? roofColor : wallColor, !roof);
    }
    for (const detail of details) {
      if (id === motelId) motelSurfaces.box(detail, detail.color);
      else solid(`${id}-facade`, detail, detail.color);
    }
    labels.push(...signs);
  }

  for (const pad of blockGround) {
    const { width, depth, style, height, id } = pad;
    const box = localBox(pad);
    solid(id, pad, groundColors[style], false);
    const paint = (x: number, z: number, width: number, depth: number, color = '#E7E7D8') =>
      solid(`${id}-paint`, box(x, height + 0.008, z, width, 0.007, depth), color);

    if (style === 'field' || style === 'helipad') {
      for (const side of [-1, 1]) {
        paint(side * (width / 2 - 0.55), 0, 0.13, depth - 1);
        paint(0, side * (depth / 2 - 0.55), width - 1, 0.13);
      }
    }
    if (style === 'field') paint(0, 0, 0.15, depth - 1.1);
    if (style === 'helipad') {
      for (const side of [-1, 1]) paint(side, 0, 0.42, 3.7, '#F6DB84');
      paint(0, 0, 2.1, 0.42, '#F6DB84');
    }
    if (pad.bays) {
      const { pitch, centerZ, depth: markingDepth, back } = parkingLayout(pad);
      for (let i = 1; i < pad.bays; i++) paint(-width / 2 + i * pitch, centerZ, 0.1, markingDepth);
      paint(0, back, width - 0.35, 0.1);
    }
    if (pad.label && !detailedGroundLabels.has(id)) {
      const signZ = -depth / 2 + 0.55;
      solid('place-sign-post', box(0, height, signZ + 0.05, 0.08, 1.25, 0.08), '#667582');
      labels.push({ ...box(0, height + 1.2, signZ, Math.min(4.2, width - 0.4), 0.78, 0), label: pad.label });
    }
  }

  for (const shelter of blockShelters) {
    const { id, width, depth, height, color } = shelter;
    const [roof, ...posts] = shelterParts(shelter);
    solid(id, roof, color, false);
    posts.forEach(part => solid('shelter-post', part, '#778692'));
    labels.push({ ...localBox(shelter)(0, height - 0.6, -depth / 2 - 0.025, Math.min(5, width - 0.12), 0.58, 0),
      label: shelter.label });
  }

  const patio = geometry();
  for (const { x, y, z } of cafeTables) {
    patio.cylinder(x, y, z, 0.72, 0.12, 0.14, '#364649');
    patio.cylinder(x, y + 0.14, z, 0.085, 0.085, 3.02, '#765243');
    patio.cylinder(x, y + 0.78, z, 1.45, 1.45, 0.1, '#FFF6E1');
    patio.cylinder(x, y + 2.75, z, 3.9, 0.16, 0.64, '#70D7DE', 8);
    patio.cylinder(x, y + 2.68, z, 3.9, 3.9, 0.07, '#49B3C0', 8);
  }
  for (const { collider } of cafeSeats) {
    const box = localBox(collider);
    const red = '#C53D3D';
    patio.box(box(0, 0.48, 0, 0.82, 0.1, 0.82), red);
    for (const side of [-1, 1]) {
      patio.box(box(side * 0.34, 0, 0.34, 0.08, 0.49, 0.08), red);
      patio.box(box(side * 0.34, 0, -0.34, 0.08, 1.14, 0.08), red);
    }
    for (const y of [0.76, 1.02]) patio.box(box(0, y, -0.34, 0.76, 0.12, 0.08), red);
  }
  patio.finish(scene, 'town-jetts-terrace-furniture');
  const motel = blockBuildings.find(building => building.id === motelId)!;
  const motelBox = localBox(motel);
  for (const [index, { x, z }] of motelUmbrellas.entries()) {
    const color = index === 0 ? '#B7D3DA' : '#D4D9BF';
    const table = motelBox(x, motelGround, z, 0, 0, 0);
    motelSurfaces.cylinder(table.x, table.y, table.z, 0.74, 0.74, 0.11, '#45443F', 12);
    motelSurfaces.cylinder(table.x, table.y + 0.11, table.z, 0.09, 0.09, 2.44, '#63574B', 8);
    motelSurfaces.cylinder(table.x, table.y + 0.76, table.z, 1.38, 1.38, 0.08, '#F0EADF', 12);
    motelSurfaces.cylinder(table.x, table.y + 2.29, table.z, 2.7, 0.13, 0.58, color, 8);
  }
  const { x: stairX, width: stairWidth, from, to } = motelStairs;
  for (const side of [-1, 1]) {
    const x = stairX + side * (stairWidth / 2 + 0.035);
    const low = motelBox(x, motelGround, from, 0, 0, 0);
    const high = motelBox(x, motelUpper, to, 0, 0, 0);
    for (const y of [0.46, 0.92]) {
      motelSurfaces.beam(new Vector3(low.x, low.y + y, low.z), new Vector3(high.x, high.y + y, high.z),
        0.085, 0.085, motelPaint.guard, 8);
    }
    for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
      const rise = motelGround + (motelUpper - motelGround) * fraction;
      motelSurfaces.box(motelBox(x, rise, from + (to - from) * fraction, 0.095, 0.97, 0.095), motelPaint.guard);
    }
  }
  motelSurfaces.finish(scene, 'town-motel-surfaces');
  for (const pump of fuelPumps) {
    const box = localBox(pump);
    solid('fuel-base', box(0, 0, 0, 1.28, 0.22, 0.92), '#506473');
    solid('fuel-pump', box(0, 0.22, 0, 1.08, 1.88, 0.7), '#ECEFE6');
    solid('fuel-band', box(0, 0.27, 0, 1.1, 0.65, 0.72), '#3B649C');
    for (const side of [-1, 1]) {
      solid('fuel-display', box(0, 1.32, side * 0.36, 0.8, 0.45, 0.04), '#273746');
      solid('fuel-readout', box(0, 1.5, side * 0.39, 0.48, 0.1, 0.025), '#ECEFE6');
      solid('fuel-hose', box(side * 0.58, 0.55, 0, 0.09, 1.05, 0.11), '#273746');
    }
  }
  for (const bar of goalFrames) solid('goal-frame', bar, '#ECEFE6');
  buildPlane(scene);

  for (const [paint, batch] of batches) {
    const mesh = batch.length === 1 ? batch[0] : Mesh.MergeMeshes(batch, true, true);
    if (mesh) {
      mesh.name = `${paint.name}-details`;
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
    }
  }
  unit.dispose();
  buildLabels(scene, 'block-labels', labels.map(label => ({
    background: '#283D4C', doubleSided: true, ...label,
  })));
}
