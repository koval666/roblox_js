import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { expect, test } from 'vitest';
import { createWorld } from './game';
import { createView } from './view';

test('блок стоит на земле и остаётся в центре при повороте камеры', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld();
    const { scene, sync } = createView(engine, world);
    const block = scene.getMeshByName('block')!;
    const ground = scene.getMeshByName('ground')!;
    block.computeWorldMatrix(true);
    expect(block.getBoundingInfo().boundingBox.minimumWorld.y).toBeCloseTo(ground.position.y);
    for (const angle of [0, Math.PI / 2]) {
      world.yaw += angle;
      world.block.x += 2;
      sync();
      expect(block.position.x).toBe(world.block.x);
      const camera = scene.activeCamera!;
      const direction = block.position.subtract(camera.position).normalize();
      expect(Vector3.Dot(camera.getDirection(Vector3.Forward()), direction)).toBeCloseTo(1);
    }
  } finally {
    engine.dispose();
  }
});
