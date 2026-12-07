import { expect, test } from 'vitest';
import { createWorld, step } from './game';
import { createInput } from './input';
import { islandPoint } from './island';

test('на бегу шаги учащаются без сброса фазы, диагональ не даёт прибавки', () => {
  const world = createWorld();
  const { player } = world;
  const input = createInput();
  input.press('KeyW');
  step(world, input.consume(), 0.2);
  expect(player.walkDistance).toBeCloseTo(0.8);
  input.press('ShiftLeft');
  const { x, z } = player;
  step(world, input.consume(), 0.2);
  expect(Math.hypot(player.x - x, player.z - z)).toBeCloseTo(1.4);
  expect(player.walkDistance).toBeCloseTo(2.2);
  input.press('KeyD');
  input.orbit(Math.PI / 4);
  input.jump();
  step(world, input.consume(), 0.2);
  expect(player.walkDistance).toBeCloseTo(3.6);
  expect(player.x - x).toBeCloseTo(1.4);
  expect(player.grounded).toBe(false);
  input.release('ShiftLeft');
  step(world, input.consume(), 0.2);
  expect(player.walkDistance).toBeCloseTo(4.4);
});

test('над водой можно бежать по настилу, в воде скорость остаётся прежней', () => {
  const world = createWorld('island');
  const start = islandPoint(590, 249);
  const deck = { ...start, y: 0, yaw: 0, width: 3, height: 0.1, depth: 5, surface: 'flat' as const };
  world.walls.push(deck);
  world.surfaces.push(deck);
  Object.assign(world.player, start, { y: 0.1 });
  world.yaw = 0;
  const run = { moveX: 0, moveZ: 1, look: 0, tilt: 0, interactions: 0, run: true };
  step(world, run, 0.3);
  expect(world.player).toMatchObject({ y: 0.1, swimming: false });
  expect(world.player.z - start.z).toBeCloseTo(2.1);
  step(world, run, 0.3);
  expect(world.player.swimming).toBe(true);
  const { z } = world.player;
  step(world, { ...run, jump: true }, 0.25);
  expect(world.player.z - z).toBeCloseTo(0.8);
  expect(world.player.y).toBe(0);
});
