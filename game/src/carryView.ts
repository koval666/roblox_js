import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { CarryItem, CarrySet } from './carry';

export function buildCarry(scene: Scene, { table, items }: CarrySet) {
  const arm = scene.getTransformNodeByName('rightArm')!;
  function material(name: string, color: string) {
    const result = new StandardMaterial(name, scene);
    result.diffuseColor = Color3.FromHexString(color);
    result.specularColor = Color3.Black();
    return result;
  }

  const stand = new TransformNode('side-table', scene);
  stand.position.set(table.x, table.y, table.z);
  stand.rotation.y = table.yaw;
  const top = CreateBox('tabletop', {}, scene);
  top.parent = stand;
  top.position.y = table.height - 0.055;
  top.scaling.set(table.width, 0.11, table.depth);
  top.material = material('oak', '#DDA66A');
  top.isPickable = false;
  const walnut = material('walnut', '#794D3D');
  for (const side of [-1, 1]) {
    const support = top.clone('table-support', stand);
    support.position.set(0, (table.height - 0.11) / 2, side * (table.depth / 2 - 0.15));
    support.scaling.set(table.width - 0.12, table.height - 0.11, 0.1);
    support.material = walnut;
  }

  const models = items.map(item => {
    const node = new TransformNode(item.id, scene);
    if (item.kind === 'book') {
      const cover = material('book-cover', '#3157C7');
      const pages = top.clone('pages', node);
      pages.position.set(0, 0.055, 0);
      pages.scaling.set(0.36, 0.07, 0.48);
      pages.material = material('paper', '#FFF1CE');
      for (const y of [0.01, 0.1]) {
        const board = top.clone('cover', node);
        board.position.set(0, y, 0);
        board.scaling.set(0.4, 0.02, 0.52);
        board.material = cover;
      }
      const spine = top.clone('spine', node);
      spine.position.set(-0.19, 0.055, 0);
      spine.scaling.set(0.02, 0.07, 0.52);
      spine.material = cover;
      const label = top.clone('title', node);
      label.position.set(0, 0.112, 0.09);
      label.scaling.set(0.26, 0.005, 0.09);
      label.material = pages.material;
    } else {
      const glaze = material('glaze', '#E94734');
      const cup = CreateCylinder('cup', { diameter: 0.3, height: 0.32, tessellation: 16 }, scene);
      cup.parent = node;
      cup.position.y = 0.16;
      cup.material = glaze;
      cup.isPickable = false;
      const drink = cup.clone('drink', node);
      drink.position.y = 0.32;
      drink.scaling.set(0.83, 0.02, 0.83);
      drink.material = walnut;
      const handle = CreateTorus('mug-handle', { diameter: 0.2, thickness: 0.045, tessellation: 12 }, scene);
      handle.parent = node;
      handle.position.set(0, 0.16, -0.16);
      handle.rotation.z = Math.PI / 2;
      handle.material = glaze;
      handle.isPickable = false;
    }
    return { item, node };
  });

  function sync(held: CarryItem | undefined) {
    for (const { item, node } of models) {
      if (item === held) {
        // Рука вытянута вперёд. Книга лежит на ладони, кружка держится за ручку.
        node.parent = arm;
        node.rotation.set(Math.PI / 2, 0, 0);
        if (item.kind === 'book') node.position.set(0, -0.64, 0.14);
        else node.position.set(0, -0.84, -0.16);
      } else {
        node.parent = null;
        node.rotation.set(0, table.yaw, 0);
        node.position.set(item.x, item.y, item.z);
      }
    }
  }

  sync(undefined);
  return sync;
}
