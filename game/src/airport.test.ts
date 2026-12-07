import { expect, test } from 'vitest';
import { blockBuildings } from './blocks';
import { createWorld, currentTarget, step, type World } from './game';
import { overpasses } from './junctions';
import { localBox } from './structures';
import { walkSpeed } from './swim';

const dt = 1 / 60;
const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const interact = { ...idle, interactions: 1 };

function go(world: World, target: { x: number; y: number; z: number }) {
  const { player } = world;
  const start = `(${player.x.toFixed(2)}, ${player.y.toFixed(2)}, ${player.z.toFixed(2)})`;
  const route = `${start} → (${target.x}, ${target.y}, ${target.z})`;
  const frames = Math.ceil(Math.hypot(target.x - player.x, target.z - player.z) / (walkSpeed * dt)) + 2;
  for (let frame = 0; frame < frames; frame++) {
    const dx = target.x - player.x;
    const dz = target.z - player.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.001) break;
    world.yaw = Math.atan2(dx, dz);
    step(world, { ...idle, moveZ: Math.min(1, distance / (walkSpeed * dt)) }, dt);
  }
  expect(player.x, route).toBeCloseTo(target.x, 2);
  expect(player.z, route).toBeCloseTo(target.z, 2);
  expect(player.y, route).toBeCloseTo(target.y, 2);
  expect(player.grounded, route).toBe(true);
  expect(player.swimming, route).toBe(false);
}

test('B07: с остановки у терминала можно перейти проспект по пандусам и вернуться', () => {
  const world = createWorld('island');
  const bridge = overpasses.find(({ z }) => z < 0)!;
  const stop = { x: 19.75, y: 0, z: -104.75 };
  const fromStop = [{ x: stop.x, y: 0, z: bridge.z - 4 },
    { x: bridge.x - 23, y: 0, z: bridge.z - 4 }, { x: bridge.x - 23, y: 0, z: bridge.z }];
  const crossing = [{ ...bridge, y: 4.5 }, { x: bridge.x + 23, y: 0, z: bridge.z }];
  Object.assign(world.player, stop);
  const route = [stop, ...fromStop, ...crossing];
  for (const target of route.slice(1)) go(world, target);
  for (const target of route.slice(0, -1).reverse()) go(world, target);
  expect(world.resets).toBe(0);
});

test('B07: от дороги соседнего района можно подняться в диспетчерскую и тем же путём выйти', () => {
  const world = createWorld('island');
  const tower = blockBuildings.find(({ id }) => id === 'airport-tower')!;
  const [entrance] = tower.entrances;
  const door = world.doors.find(({ id }) => id === entrance.id)!;
  const box = localBox(tower);
  const at = (x: number, y: number, z: number) => box(x, y, z, 0, 0, 0);
  const start = { x: 19.75, y: 0, z: -74 };
  const approach = [{ x: 15.75, y: 0, z: -74 }, { x: 14.3, y: 0, z: -78 },
    { x: -8.7, y: 0, z: -78 }, entrance.approach];
  Object.assign(world.player, start);
  for (const target of approach) go(world, target);
  world.yaw = Math.atan2(door.x - world.player.x, door.z - world.player.z);
  expect(currentTarget(world)).toBe(door);
  step(world, interact, 0.5);
  expect(door.progress).toBe(1);
  const lobby = [at(entrance.offset, 0.01, -1.85), at(-1.3, 0.01, -1.85)];
  // На каждом уровне идём по центрам обоих маршей и поперёк открытых площадок.
  const switchbacks = [
    [0.01, 1.555, 3.1],
    [3.1, 4.65, 6.2],
    [6.2, 8.6, 11],
  ].flatMap(([lower, middle, upper]) => [
    at(-1.3, lower, -2.05), at(-1.3, middle, 2.05),
    at(1.3, middle, 2.05), at(1.3, upper, -2.05),
  ]);
  const aisle = [at(-0.8, 11, -2.05), at(-0.8, 11, -1.35)];
  const route = [...lobby, ...switchbacks, ...aisle];
  for (const target of route) go(world, target);

  const seat = world.places.find(({ id }) => id.startsWith('airport-tower-dispatch-'))!;
  world.yaw = Math.atan2(seat.x - world.player.x, seat.z - world.player.z);
  expect(currentTarget(world)).toBe(seat);
  step(world, interact, dt);
  expect(world.player.rest).toBe(seat);
  step(world, interact, dt);
  expect(world.player.rest).toBeUndefined();
  for (const target of [start, ...approach, ...route].reverse()) go(world, target);
  expect(door.progress).toBe(1);
  expect(world.resets).toBe(0);
});
