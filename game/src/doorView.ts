import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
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

  const leaves = doors.map(door => {
    const { width, height, depth } = door.collider;
    const name = `${door.id}-door`;
    const leaf = new TransformNode(name, scene);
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
