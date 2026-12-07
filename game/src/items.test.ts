import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { expect, test } from 'vitest';
import { actionLabel, createWorld, currentTarget, resetPlayer, step } from './game';
import { createView } from './view';

const use = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 };

test.each(['chair', 'bed'])('вещь остаётся в руке во время отдыха (%s), возврат восстанавливает ходьбу и стол', kind => {
  const world = createWorld();
  const { player, tables, places } = world;
  const [book, mug] = tables[0].items;
  world.yaw = Math.PI / 2;
  Object.assign(player, { x: book.x - 1.4, y: 0.01, z: book.z });
  step(world, use, 1 / 60);
  expect(player.held).toBe(book);
  player.z = mug.z;
  expect(currentTarget(world)).toBe(mug);
  step(world, use, 1 / 60);
  expect(player.held).toBe(book);
  const place = places.find(p => p.kind === kind)!;
  world.yaw = kind === 'chair' ? 0 : -Math.PI / 2;
  player.x = place.x - 1.6 * Math.sin(world.yaw);
  player.z = place.z - 1.6 * Math.cos(world.yaw);
  step(world, use, 1 / 60);
  expect(player.rest).toBe(place);
  const walk = { ...use, moveZ: 1, interactions: 0, look: Math.PI };
  step(world, walk, 0.2);
  expect(currentTarget(world)).toBe(place);
  expect(player.held).toBe(book);
  expect(player.walkDistance).toBe(0);
  resetPlayer(world);
  expect(player.rest).toBeUndefined();
  expect(player.held).toBeUndefined();
  expect(tables[0].items).toEqual([book, mug]);
  step(world, walk, 0.2);
  expect(player.walkDistance).toBeGreaterThan(0);
});

test('из комнаты можно переключить только свою лампу, через фасад нельзя', () => {
  const world = createWorld();
  const engine = new NullEngine();
  try {
    const { scene, sync } = createView(engine, world);
    for (const control of world.switches) {
      const lamp = scene.getMeshByName(control.id + '-lamp')!;
      const off = lamp.material;
      for (const side of [-1, 1]) {
        world.player.x = control.x + side * Math.sin(control.yaw);
        world.player.z = control.z + side * Math.cos(control.yaw);
        world.yaw = control.yaw + (side > 0 ? Math.PI : 0);
        if (side < 0) expect(currentTarget(world)).not.toBe(control);
      }
      expect(currentTarget(world)).toBe(control);
      step(world, use, 1 / 60);
      sync();
      expect(world.switches.filter(item => item.on)).toEqual([control]);
      expect(actionLabel(control, world.player)).toBe('Выключить свет');
      expect(lamp.material).not.toBe(off);
      step(world, use, 1 / 60);
      sync();
      expect(lamp.material).toBe(off);
    }
  } finally {
    engine.dispose();
  }
});
