import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { createCarrySet, toggleCarry, type CarryItem } from './carry';
import { buildCarry } from './carryView';
import { findInteraction } from './interaction';
import { loadMap } from './map';

const house = loadMap().objects.filter(object => object.type === 'house').find(h => h.id === 'peach')!;

test('обе вещи доступны у своих мест, занятая рука блокирует подмену', () => {
  const { table, items } = createCarrySet(house);
  const player = { held: undefined as CarryItem | undefined };
  expect(items.map(item => item.kind)).toEqual(['book', 'mug']);
  for (const item of items) {
    const pose = { x: item.x - 1.2, y: house.y, z: item.z, yaw: Math.PI / 2 };
    expect(findInteraction(pose, items, [table])).toBe(item);
    toggleCarry(player, item);
    toggleCarry(player, items.find(other => other !== item)!);
    expect(player.held).toBe(item);
    expect(findInteraction(pose, items, [table])).toBe(item);
    toggleCarry(player, item);
    expect(player.held).toBeUndefined();
  }
});

test('одна модель следует за рукой и возвращается на повёрнутый стол', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const arm = new TransformNode('rightArm', scene);
    arm.rotation.x = -Math.PI / 2;
    const set = createCarrySet({ ...house, yaw: 0.7 });
    const sync = buildCarry(scene, set);
    const count = scene.meshes.length;
    for (const item of set.items) {
      const node = scene.getTransformNodeByName(item.id)!;
      const start = node.computeWorldMatrix(true).clone();
      expect(start.getTranslation().y).toBeCloseTo(set.table.y + set.table.height);
      sync(item);
      const before = node.computeWorldMatrix(true).getTranslation();
      expect(node.getWorldMatrix().m[5]).toBeCloseTo(1);
      expect(before.z).toBeGreaterThan(0.55);
      arm.position.x += 3;
      sync(item);
      expect(node.computeWorldMatrix(true).getTranslation().x).toBeCloseTo(before.x + 3);
      sync(undefined);
      expect(node.computeWorldMatrix(true).equals(start)).toBe(true);
      expect(scene.meshes).toHaveLength(count);
      expect(scene.getTransformNodeByName(item.id)).toBe(node);
    }
  } finally {
    engine.dispose();
  }
});
