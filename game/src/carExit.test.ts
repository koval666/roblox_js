import { expect, test } from 'vitest';
import { supportHeight } from './collision';
import { enterCar, leaveCar } from './driving';
import { actionLabel, createWorld, currentTarget, step } from './game';
import { createInput } from './input';
import { rises } from './junctions';
import { driverSeat, exitPoints, syncVehicle } from './vehicles';

test('взгляд выбирает одну из соседних машин, короткое нажатие на заднем ходу не высаживает', () => {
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
  expect(actionLabel(compact, world)).toBe('Удерживайте, чтобы выйти');
  step(world, use, 1 / 60);
  expect(world.driving).toBe(compact);
  expect(world.player).toMatchObject(driverSeat(compact));
  expect(world.carExitRequested).toBe(false);
  compact.speed = 0;
  step(world, use, 1 / 60);
  expect(world.driving).toBeUndefined();
  expect(compact.speed).toBe(0);
});

test.each([1, -1])('все машины на уклоне, направление %i — удержание E гасит тягу до остановки без реверса', direction => {
  const world = createWorld('island');
  const ramp = rises[0];
  for (const car of world.vehicles) {
    Object.assign(car, { x: ramp.x, y: ramp.height / 2, z: ramp.z, yaw: ramp.yaw, speed: direction * 5.1 });
    syncVehicle(car, world.surfaces);
    enterCar(world, car);
    const input = createInput();
    input.press(direction > 0 ? 'KeyW' : 'KeyS');
    input.press('KeyD');
    input.press('KeyE');
    step(world, input.consume(true), 0.25);
    expect(world.driving).toBe(car);
    expect(car.speed).toBeCloseTo(direction * 2.1);
    expect(car.yaw).toBe(ramp.yaw);
    expect(actionLabel(car, world)).toBe('Торможение…');
    step(world, input.consume(true), 0.25);
    expect(car.speed).toBe(0);
    expect(world.driving).toBeUndefined();
    expect(world.player.y).toBeCloseTo(supportHeight({ ...world.player, y: Infinity }, [ramp]));
    expect(input.consume().interactions).toBe(0);
    Object.assign(car, car.spawn);
    syncVehicle(car, world.surfaces);
  }
});

test('отпускание до остановки сразу возвращает тягу и отменяет выход даже при последующей остановке', () => {
  const world = createWorld();
  const [car] = world.vehicles;
  enterCar(world, car);
  car.speed = 4;
  const input = createInput();
  input.press('KeyW');
  input.press('KeyE');
  step(world, input.consume(true), 0.2);
  expect(car.speed).toBeCloseTo(1.6);
  input.release('KeyE');
  step(world, input.consume(true), 0.1);
  expect(car.speed).toBeCloseTo(2.2);
  input.press('Space');
  step(world, input.consume(true), 0.3);
  expect(car.speed).toBe(0);
  expect(world.driving).toBe(car);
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
  car.speed = 1;
  const held = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1, exitHeld: true };
  step(world, held, 0.2);
  expect(car.speed).toBe(0);
  expect(world.driving).toBe(car);
  expect(actionLabel(car, world)).toBe('Выход перекрыт');
  slab.y = 3;
  step(world, { ...held, interactions: 0 }, 0.1);
  expect(world.driving).toBe(car);
  leaveCar(world);
  expect(world.driving).toBeUndefined();
  const exit = exitPoints(car)[1];
  expect(world.player).toMatchObject({ x: exit.x, z: exit.z });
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
