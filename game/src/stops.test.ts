import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { createWorld, currentTarget, step } from './game';
import { busStops, parkedAmbulance, stopWalls } from './stops';
import { buildStops } from './stopsView';
import { localBox } from './structures';
import { walkAndSwim } from './swim';

const island = createWorld('island');
const interact = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 };

test.each(busStops)('$shelter.id: под навесом можно сесть, встать и пройти насквозь', ({ shelter, bench }) => {
  const world = createWorld('island');
  const front = localBox(bench.collider)(0, 0, 1.5, 0, 0, 0);
  Object.assign(world.player, front);
  world.yaw = bench.yaw + Math.PI;
  expect(currentTarget(world)).toBe(bench);
  step(world, interact, 0);
  expect(world.player.rest).toBe(bench);
  step(world, interact, 0);
  expect(world.player.rest).toBeUndefined();
  const frontDistance = (world.player.x - bench.x) * Math.sin(bench.yaw)
    + (world.player.z - bench.z) * Math.cos(bench.yaw);
  expect(frontDistance).toBeGreaterThan(0.9);

  const at = localBox(shelter);
  const start = at(0, 0, -1.8, 0, 0, 0);
  const end = at(0, 0, 1.8, 0, 0, 0);
  const sin = Math.sin(shelter.yaw);
  const cos = Math.cos(shelter.yaw);
  const walker = { ...start, grounded: true, swimming: false, verticalSpeed: 0 };
  const there = walkAndSwim(walker, sin, cos, world.walls, world.surfaces, 0.9);
  expect(there.x).toBeCloseTo(end.x);
  expect(there.z).toBeCloseTo(end.z);
  expect(there.swimming).toBe(false);
  const back = walkAndSwim(there, -sin, -cos, world.walls, world.surfaces, 0.9);
  expect(back.x).toBeCloseTo(start.x);
  expect(back.z).toBeCloseTo(start.z);
});

test('уличные элементы зарегистрированы в островном мире', () => {
  expect(busStops).toHaveLength(4);
  expect(stopWalls.every(wall => island.walls.includes(wall))).toBe(true);
  const street = createWorld('street');
  expect(stopWalls.every(wall => !street.walls.includes(wall))).toBe(true);
  expect(island.vehicles.every(vehicle => vehicle.collider !== parkedAmbulance)).toBe(true);
});

test('детали остановок, скорой и парковки собираются в статические модели', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    new FreeCamera('test', new Vector3(0, 8, 0), scene);
    buildStops(scene);
    scene.render();
    for (const id of [...busStops.map(({ shelter }) => shelter.id), 'town-hospital-ambulance', 'town-plaza-parking']) {
      const mesh = scene.getMeshByName(`${id}-details`);
      expect(mesh?.isWorldMatrixFrozen).toBe(true);
      expect(mesh?.isPickable).toBe(false);
    }
  } finally {
    engine.dispose();
  }
});
