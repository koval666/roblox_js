import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { CreateBox, CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { Door } from './doors';

export function buildDoors(scene: Scene, doors: readonly Door[]): () => void {
  function material(name: string, color: Color3) {
    const result = new StandardMaterial(name, scene);
    result.diffuseColor = color;
    result.specularColor = Color3.Black();
    return result;
  }

  const glass = material('door-frosted-glass', Color3.FromHexString('#78989F'));
  const handle = material('door-brass', Color3.FromHexString('#BC9A5A'));
  handle.specularColor = Color3.FromHexString('#D2BB90').scale(0.32);
  let publicPaint: StandardMaterial | undefined;

  const leaves = doors.flatMap(door => door.secondLeaf ? [door, door.secondLeaf] : [door]).map(door => {
    const { width, height, depth } = door.collider;
    const name = `${door.id}-door`;
    const leaf = new TransformNode(name, scene);
    if (door.finish) {
      publicPaint ??= material('public-door-paint', Color3.White());
      buildPublicLeaf(scene, leaf, door, publicPaint);
      return { leaf, door };
    }
    const paint = Color3.FromHexString(door.color);
    const base = material(`${name}-paint`, paint.scale(0.47));
    const trim = material(`${name}-trim`, paint.scale(0.66));
    const inset = material(`${name}-inset`, paint.scale(0.54));

    function box(id: string, surface: StandardMaterial, x: number, y: number, z: number,
      width: number, height: number, depth: number) {
      const mesh = CreateBox(`${name}-${id}`, { width, height, depth }, scene);
      mesh.parent = leaf;
      mesh.position.set(x, y, z);
      mesh.material = surface;
      mesh.isPickable = false;
    }

    box('slab', base, 0, height / 2, 0, width, height, depth);
    for (const side of [-1, 1]) {
      const face = side === -1 ? 'front' : 'back';
      const surface = side * depth / 2;
      const relief = Math.min(0.025, depth / 4);
      const rimZ = surface + side * relief * 0.28;
      const insertZ = surface + side * relief * 0.63;
      box(`${face}-glass-frame`, trim, 0, height * 0.755, rimZ, width * 0.62, height * 0.32, relief);
      box(`${face}-glass`, glass, 0, height * 0.755, insertZ, width * 0.55, height * 0.275, relief * 0.7);
      for (const offset of [-1, 1]) {
        const x = offset * width * 0.165;
        box(`${face}-panel-trim-${offset}`, trim, x, height * 0.275, rimZ, width * 0.28, height * 0.36, relief);
        box(`${face}-panel-${offset}`, inset, x, height * 0.275, insertZ, width * 0.235, height * 0.31, relief * 0.7);
      }
      const latchX = width * 0.381;
      box(`${face}-handle-plate`, base, latchX, height * 0.49, rimZ, width * 0.087, height * 0.075, relief * 1.7);
      box(`${face}-handle-stem`, handle, latchX, height * 0.501, surface + side * relief * 1.12,
        width * 0.035, height * 0.025, relief * 2);
      box(`${face}-handle`, handle, latchX - width * 0.042, height * 0.501, surface + side * relief * 1.95,
        width * 0.116, height * 0.021, relief * 1.2);
    }

    return { leaf, door };
  });

  function sync() {
    for (const { leaf, door } of leaves) {
      const { x, y, z, yaw } = door.collider;
      leaf.position.set(x, y, z);
      leaf.rotation.y = yaw;
    }
  }

  sync();
  return sync;
}

function buildPublicLeaf(scene: Scene, leaf: TransformNode, door: Door, material: StandardMaterial) {
  const { width, height, depth } = door.collider;
  const frame = Color3.FromHexString('#304556');
  const panel = door.finish === 'service' ? Color3.FromHexString(door.color).scale(0.82)
    : Color3.FromHexString('#79ADB6');
  const metal = Color3.FromHexString('#E4EEF0');
  const rail = 0.1;
  const parts: VertexData[] = [];

  function box(color: Color3, x: number, y: number, z: number,
    width: number, height: number, depth: number) {
    const data = CreateBoxVertexData({ width, height, depth });
    data.transform(Matrix.Translation(x, y, z));
    const rgba = [...color.asArray(), 1];
    data.colors = Array.from({ length: data.positions!.length / 3 }, () => rgba).flat();
    parts.push(data);
  }

  // Вставки занимают только просветы рамы. На внешних торцах видна одна грань.
  const innerWidth = width - 2 * rail;
  const dividerY = height * 0.23;
  for (const [bottom, top] of [[rail, dividerY - rail / 2], [dividerY + rail / 2, height - rail]]) {
    box(panel, 0, (bottom + top) / 2, 0, innerWidth, top - bottom, depth * 0.65);
  }
  const latchX = (width / 2 - 0.21) * (door.hingeSide === 'left' ? 1 : -1);
  for (const side of [-1, 1]) {
    box(frame, side * (width - rail) / 2, height / 2, 0, rail, height, depth);
    box(frame, 0, (height + side * (height - rail)) / 2, 0, innerWidth, rail, depth);
    box(metal, latchX, height * 0.5, side * depth / 2, 0.045, 0.31, 0.065);
  }
  box(frame, 0, dividerY, 0, innerWidth, rail, depth);

  const mesh = new Mesh(`${leaf.name}-panel`, scene);
  parts[0].merge(parts.slice(1)).applyToMesh(mesh);
  mesh.parent = leaf;
  mesh.material = material;
  mesh.isPickable = false;
}
