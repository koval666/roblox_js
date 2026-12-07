import { Ray } from '@babylonjs/core/Culling/ray';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { expect, test } from 'vitest';
import { cemetery, cemeteryCoffin, cemeteryExit, cemeteryLanding, cemeteryOpening } from './cemetery';
import { actionLabel, createWorld, currentTarget, resetPlayer, step, type World } from './game';
import { createView } from './view';

const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const dt = 1 / 60;
const { x } = cemeteryExit;

function follow(world: World, x: number, z: number) {
  const dx = x - world.player.x;
  const dz = z - world.player.z;
  const distance = Math.hypot(dx, dz);
  const frames = Math.ceil(distance / (4 * dt));
  world.yaw = 0;
  for (let frame = 0; frame < frames; frame++) {
    step(world, { ...idle, moveX: dx / distance, moveZ: dz / distance }, distance / (4 * frames));
  }
  expect(world.player.x).toBeCloseTo(x);
  expect(world.player.z).toBeCloseTo(z);
}

function enterCemetery(world: World) {
  follow(world, x, 91.85);
  expect(world.cemetery).toBe(true);
  expect(world.player.grounded).toBe(false);
  for (let frame = 0; frame < 60; frame++) step(world, idle, dt);
  expect(world.player.y).toBeCloseTo(cemeteryCoffin.y);
  expect(world.player.grounded).toBe(true);
}

test('B06: шагом от больницы через третью могилу к гробу Agency и обратно', () => {
  const world = createWorld('island');
  Object.assign(world.player, { x: 19.75, z: 64, y: 0 });
  for (const [x, z] of [[19.75, 93.5], [14, 93.5], [12.5, 90.8], [1, 90.8]]) follow(world, x, z);
  expect(world.cemetery).toBe(false);
  expect(cemetery.graves.filter(({ secret }) => secret)).toEqual([cemetery.graves[2]]);
  expect(cemeteryCoffin.from).toBe(cemetery.id);

  enterCemetery(world);
  follow(world, cemeteryCoffin.coffin.x, cemeteryCoffin.coffin.z - 1.3);
  expect(world.player.y).toBeCloseTo(cemeteryCoffin.y);
  expect(world.player.swimming).toBe(false);
  follow(world, x, 92);

  world.yaw = Math.PI;
  expect(currentTarget(world)).toBe(cemeteryExit);
  expect(actionLabel(cemeteryExit, world)).toBe('Подняться из склепа');
  const landing = cemeteryLanding(world)!;
  step(world, { ...idle, interactions: 1 }, dt);
  expect(world.cemetery).toBe(false);
  expect(world.player).toMatchObject(landing);
  expect(world.player.grounded).toBe(true);
  follow(world, 12.5, 90.8);
  follow(world, 14, 93.5);
  follow(world, 19.75, 93.5);
  follow(world, 19.75, 64);
  expect(world.resets).toBe(0);
});

test('возврат проходит рядом с препятствием у могилы, сброс выводит из склепа', () => {
  const world = createWorld('island');
  Object.assign(world.player, { x, z: 90.8, y: 0 });
  enterCemetery(world);
  const blocked = cemeteryLanding(world)!;
  world.walls.push({ ...blocked, width: 1.6, height: 1.72, depth: 1.6 });
  const fallback = cemeteryLanding(world)!;
  expect(fallback.x).not.toBe(blocked.x);
  world.yaw = Math.PI;
  step(world, { ...idle, interactions: 1 }, dt);
  expect(world.player).toMatchObject(fallback);
  expect(world.cemetery).toBe(false);
  follow(world, fallback.x, 91.3);
  follow(world, x, 91.3);
  enterCemetery(world);
  resetPlayer(world);
  expect(world.cemetery).toBe(false);
  expect(world.player).toMatchObject(world.map.spawn);
});

test('на месте шахты в геометрии острова отверстие, соседние участки газона остаются на месте', () => {
  const engine = new NullEngine();
  try {
    const { scene } = createView(engine, createWorld('island'));
    const island = scene.getMeshByName('island')!;
    const { minX, minZ, maxZ } = cemeteryOpening;
    function crossesGround(x: number, z: number) {
      return new Ray(new Vector3(x, 2, z), Vector3.Down(), 2.1).intersectsMesh(island).hit;
    }
    expect(crossesGround(x, (minZ + maxZ) / 2)).toBe(false);
    expect(crossesGround(x, minZ - 0.1)).toBe(true);
    expect(crossesGround(x, maxZ + 0.1)).toBe(true);
    expect(crossesGround(minX - 0.1, (minZ + maxZ) / 2)).toBe(true);
    expect(scene.getMeshByName(cemetery.id)).toBeTruthy();
    expect(scene.getMeshByName(cemeteryCoffin.id)).toBeTruthy();
  } finally {
    engine.dispose();
  }
});
