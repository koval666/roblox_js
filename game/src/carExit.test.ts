import { expect, test } from 'vitest';
import { enterCar, leaveCar } from './driving';
import { actionLabel, createWorld, currentTarget, step } from './game';
import { driverSeat, exitPoints, syncVehicle } from './vehicles';

test('взгляд выбирает одну из соседних машин, на заднем ходу выйти нельзя', () => {
  const world = createWorld();
  const [sedan, compact] = world.vehicles;
  Object.assign(compact, { x: sedan.x, z: sedan.z + 3.6 });
  syncVehicle(compact);
  Object.assign(world.player, { x: sedan.x, y: sedan.y, z: sedan.z + 1.8 });
  world.yaw = Math.PI;
  expect(currentTarget(world)).toBe(sedan);
  world.yaw = 0;
  expect(currentTarget(world)).toBe(compact);
  const use = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 };
  step(world, use, 1 / 60);
  step(world, { ...use, moveZ: -1, interactions: 0 }, 0.1);
  expect(compact.speed).toBeLessThan(0);
  expect(sedan).toMatchObject(sedan.spawn);
  expect(actionLabel(compact, world)).toBe('Сначала остановитесь');
  step(world, use, 1 / 60);
  expect(world.driving).toBe(compact);
  expect(world.player).toMatchObject(driverSeat(compact));
  compact.speed = -0.005;
  step(world, use, 1 / 60);
  expect(world.driving).toBeUndefined();
  expect(compact.speed).toBe(0);
});

test('машина и низкое перекрытие закрывают выходы, после освобождения можно выйти на тротуар', () => {
  const world = createWorld();
  const [car, parked] = world.vehicles;
  enterCar(world, car);
  const [left, right] = exitPoints(car);
  Object.assign(parked, { x: left.x, z: left.z + 0.8 });
  syncVehicle(parked);
  const slab = { ...right, y: 1.9, width: 1, depth: 1, height: 0.15, surface: 'flat' as const };
  world.walls.push(slab);
  world.surfaces.push(slab);
  leaveCar(world);
  expect(world.driving).toBe(car);
  expect(actionLabel(car, world)).toBe('Выход перекрыт');
  slab.y = 3;
  leaveCar(world);
  expect(world.driving).toBeUndefined();
  expect(world.player).toMatchObject({ x: right.x, z: right.z });
  expect(world.player.y).toBeCloseTo(0.02);
  expect(world.exitBlocked).toBe(false);
});

test('при большом перепаде высоты у левой двери игрок выходит справа', () => {
  const world = createWorld();
  const [car] = world.vehicles;
  enterCar(world, car);
  const [left, right] = exitPoints(car);
  const ledge = { ...left, width: 1, depth: 1, height: 0.8, surface: 'flat' as const };
  world.walls.push(ledge);
  world.surfaces.push(ledge);
  leaveCar(world);
  expect(world.player).toMatchObject({ x: right.x, z: right.z });
});

test('тонкая перегородка у двери не даёт выйти сквозь неё на свободное место', () => {
  const world = createWorld();
  const [car] = world.vehicles;
  enterCar(world, car);
  const [left, right] = exitPoints(car);
  world.walls.push({ ...left, z: left.z - 0.64, yaw: 0, width: 1, depth: 0.04, height: 2 });
  leaveCar(world);
  expect(world.player).toMatchObject({ x: right.x, z: right.z });
});
