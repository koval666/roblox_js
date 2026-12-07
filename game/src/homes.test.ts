import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { segmentFraction, walk } from './collision';
import { createDoor, toggleDoor, updateDoor } from './doors';
import { createHome, garageParts, homePartitions } from './homes';
import { createVehicles, exitPoints, syncVehicle } from './vehicles';
import { advanceVehicle } from './vehicleMotion';
import { findInteraction } from './interaction';
import { buildStreet } from './streetView';
import { houseCeiling, houseFloor, houseLevels, houseWalls, localBox } from './structures';

const origin = { x: 0, y: 0, z: 0, yaw: 0 };

test.each([1, 2, 'garage'] as const)('план %s — вход, все комнаты и обратный путь', plan => {
  const house = createHome('first', { x: 17, y: 0, z: -36, yaw: 0.74 }, plan);
  const other = createHome('second', origin, plan);
  const door = createDoor(house);
  const neighbour = createDoor(other);
  const { slabs, steps, rails } = houseLevels(house);
  const partitions = [...homePartitions(house), ...garageParts(house)];
  const surfaces = [houseFloor(house), ...slabs, ...steps];
  const walls = [...houseWalls(house), ...partitions, houseCeiling(house), ...surfaces, ...rails, door.collider];
  const box = localBox(house);
  const local = (x: number, y: number, z: number) => box(x, y, z, 0, 0, 0);
  const outside = -house.depth / 2 - 1;
  const player = local(0, 0, outside);
  expect(findInteraction(player, [door, neighbour], walls)).toBe(door);
  expect(toggleDoor(door, player)).toBe(true);
  updateDoor(door, player, 1);
  expect(door.progress).toBe(1);
  expect(neighbour).toMatchObject({ id: 'second', isOpen: false, progress: 0 });

  function go(x: number, z: number, y = 0.01) {
    const target = local(x, y, z);
    const dx = target.x - player.x;
    const dz = target.z - player.z;
    const next = walk(player, dx, dz, walls, surfaces, Math.hypot(dx, dz) / 4);
    expect(next.x).toBeCloseTo(target.x);
    expect(next.z).toBeCloseTo(target.z);
    expect(next.y).toBeCloseTo(target.y);
    Object.assign(player, next);
  }

  expect(segmentFraction(local(0, 1, 2), local(-3, 1, 2), partitions)).toBeLessThan(1);
  go(0, 0);
  go(-3, 0);
  go(0, 0);
  if (house.floors === 1) {
    go(3, 0);
    go(0, 0);
  } else {
    const upper = house.height / 2;
    go(0, -3.5);
    go(4.7, -3.5);
    go(4.7, 3.5, upper);
    go(0, 3.5, upper);
    for (const z of [2.7, -1.6]) {
      go(0, z, upper);
      go(-4, z, upper);
      go(0, z, upper);
    }
    go(0, 3.5, upper);
    go(4.7, 3.5, upper);
    go(4.7, -3.5);
    go(0, -3.5);
  }
  go(0, outside, 0);
});

test('фургон заезжает в повёрнутый гараж целиком, остаётся место для выхода', () => {
  const house = createHome('garage', { ...origin, yaw: 0.7 }, 'garage');
  const walls = [...houseWalls(house), ...garageParts(house)];
  const car = createVehicles()[2];
  const pose = localBox(house)(7.8, 0, -9, 0, 0, 0);
  Object.assign(car, { x: pose.x, z: pose.z, yaw: pose.yaw });
  syncVehicle(car);
  const surfaces = walls.filter(w => w.surface);
  advanceVehicle(car, 0, 1, 2, walls, surfaces, 120);
  const centre = localBox(house)(7.8, 0, 0, 0, 0, 0);
  expect(Math.hypot(car.x - centre.x, car.z - centre.z)).toBeLessThan(4 - car.model.depth / 2);
  expect(car.speed).toBe(0);
  const exit = exitPoints(car)[0];
  const path = walk(exit, -Math.sin(car.yaw) * 7, -Math.cos(car.yaw) * 7, walls, surfaces, 2);
  expect(Math.hypot(path.x - exit.x, path.z - exit.z)).toBeCloseTo(7);
  advanceVehicle(car, 0, -1, 2, walls, surfaces, 120);
  expect(Math.hypot(car.x - centre.x, car.z - centre.z)).toBeGreaterThan(4 + car.model.depth / 2);
});

test('у каждого этажа есть окна на фасаде, с боков и сзади', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const houses = [createHome('one', origin, 1), createHome('two', { ...origin, x: 20 }, 2)];
    buildStreet(scene, { spawn: origin, objects: houses });
    for (const house of houses) {
      const nodes = scene.getTransformNodeByName(house.id)!.getChildTransformNodes(true);
      const floors = house.floors!;
      for (let i = 0; i < floors; i++) {
        const windows = nodes.filter(node => node.name.endsWith('-window')
          && Math.floor(node.position.y * floors / house.height) === i);
        expect(windows.map(node => node.name).sort()).toEqual([
          'front-window', 'front-window', 'rear-window', 'side-window', 'side-window',
        ]);
      }
    }
  } finally {
    engine.dispose();
  }
});
