import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import {
  blockBuildings, blockGround, blockPlane, blockPlaneParts, blockShelters, blockUpperRooms,
  shelterParts, type BlockGround,
} from './blocks';
import { buildLabels } from './labelsView';
import { localBox, type WallBox } from './structures';

const groundColors: Record<BlockGround['style'], string> = {
  paving: '#8E9BA5', parking: '#626D7A', drive: '#788590', field: '#80A75B', court: '#495969',
  paddock: '#B9A46D', helipad: '#485661', deck: '#A6896E',
};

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

  const labels: (WallBox & { label: string })[] = [];

  for (const building of blockBuildings) {
    const { id, color, width, depth, height, entrances } = building;
    const facade = -depth / 2;
    const box = localBox(building);
    for (const wall of building.walls) {
      const roof = wall.y === height;
      solid(roof ? id : `${id}-shell`, wall, roof ? '#596675' : color, !roof);
    }
    const doorHeight = Math.max(...entrances.map(door => door.height));
    const signWidth = Math.min(width - 0.5, 9.5);
    const signHeight = Math.min(1.2, height - doorHeight - 0.1);
    labels.push({ ...box(0, doorHeight + 0.06, facade - 0.13, signWidth, signHeight, 0), label: building.label });

    for (const door of entrances) {
      const { offset, width, height } = door;
      const trim = '#EBF2F2';
      solid('entry-threshold', box(offset, 0.034, facade - 0.38, width, 0.015, 1.25), '#D6E1DE');
      solid('entry-lintel', box(offset, height, facade - 0.045, width, 0.08, 0.1), trim);
      for (const side of [-1, 1]) {
        solid('entry-jamb', box(offset + side * (width / 2 + 0.025), 0, facade - 0.045, 0.05, height, 0.1), trim);
      }
    }

    for (let x = -(width - 2) / 2; x <= width / 2 - 0.9; x += 2) {
      if (entrances.some(door => Math.abs(x - door.offset) < door.width / 2 + 0.85)) continue;
      solid('front-window', box(x, 1.1, facade - 0.015, 1.45, 1.45, 0.04), '#3C657B');
      solid('front-window-sill', box(x, 1.03, facade - 0.06, 1.53, 0.10, 0.14), '#D9E3E6');
    }

    if (height >= 6) {
      const upperRoom = blockUpperRooms.find(room => room.buildingId === id);
      solid('upper-window-band', box(0, height - 1.82, facade - 0.03, width - 0.5, 1.17, 0.07), upperRoom?.color ?? '#3C657B');
      if (upperRoom) {
        labels.push({ ...box(0, height - 1.77, facade - 0.13, Math.min(8, width - 0.2), 0.98, 0), label: upperRoom.label });
      }
    }
  }

  for (const pad of blockGround) {
    const { width, depth, style, height, id } = pad;
    const box = localBox(pad);
    solid(id, pad, groundColors[style], false);
    const paint = (x: number, z: number, width: number, depth: number, color = '#E7E7D8') =>
      solid(`${id}-paint`, box(x, height + 0.008, z, width, 0.007, depth), color);

    if (style === 'field' || style === 'paddock' || style === 'helipad' || style === 'court') {
      for (const side of [-1, 1]) {
        paint(side * (width / 2 - 0.55), 0, 0.13, depth - 1);
        paint(0, side * (depth / 2 - 0.55), width - 1, 0.13);
      }
    }
    if (style === 'field' || style === 'court') paint(0, 0, 0.15, depth - 1.1);
    if (style === 'helipad') {
      for (const side of [-1, 1]) paint(side, 0, 0.42, 3.7, '#F6DB84');
      paint(0, 0, 2.1, 0.42, '#F6DB84');
    }
    if (pad.bays) {
      const pitch = width / pad.bays;
      const markingDepth = Math.min(depth / 2 - 0.1, 4.7);
      const back = depth / 2 - 0.3;
      for (let i = 1; i < pad.bays; i++) paint(-width / 2 + i * pitch, back - markingDepth / 2, 0.1, markingDepth);
      paint(0, back, width - 0.35, 0.1);
    }
    if (style === 'deck') {
      for (let z = -depth / 2 + 0.45; z < depth / 2; z += 0.85) paint(0, z, width - 0.14, 0.035, '#746050');
    }
    if (pad.label) {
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

  const { fuselage, wings, tail } = blockPlaneParts;
  const aircraft = CreateSphere(blockPlane.id, { diameter: 1, segments: 10 }, scene);
  aircraft.scaling.set(fuselage.width, fuselage.height, fuselage.depth);
  aircraft.position.set(fuselage.x, fuselage.y + fuselage.height / 2, fuselage.z);
  aircraft.material = material('#E6EBF1');
  aircraft.isPickable = false;
  aircraft.freezeWorldMatrix();
  solid('airport-plane-wings', wings, '#ABBED3');
  solid('airport-plane-tail', tail, '#6489AB');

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
    ...label, background: '#283D4C', doubleSided: true,
  })));
}
