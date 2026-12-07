import { expect, test } from 'vitest';
import { actionLabel, createWorld, currentTarget, resetPlayer, step, type World } from './game';
import { driverSeat, exitPoints } from './vehicles';
import { enterCar, recoverCar } from './driving';
import { createInput } from './input';

const use = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 };
function enter(world: World, index = 0) {
  const car = world.vehicles[index];
  Object.assign(world.player, exitPoints(car)[0]);
  world.yaw = Math.atan2(car.x - world.player.x, car.z - world.player.z);
  expect(currentTarget(world)).toBe(car);
  step(world, use, 1 / 60);
  expect(world.driving).toBe(car);
  expect(world.player).toMatchObject(driverSeat(car));
  return car;
}

test('за рулём только выбранная машина, выход возможен после остановки со свободной стороны', () => {
  const world = createWorld();
  const car = enter(world, 1);
  car.speed = 5;
  step(world, use, 1 / 60);
  expect(world.driving).toBe(car);
  car.speed = 0;
  const [left, right] = exitPoints(car);
  world.walls.push({ ...left, width: 0.25, depth: 0.25, height: 2 });
  step(world, use, 1 / 60);
  expect(world.driving).toBeUndefined();
  expect(world.player.x).toBeCloseTo(right.x);
  expect(world.player.z).toBeCloseTo(right.z);
});

test('заблокированные выходы оставляют игрока в машине с подсказкой', () => {
  const world = createWorld();
  const car = enter(world);
  for (const point of exitPoints(car)) world.walls.push({ ...point, width: 0.5, depth: 0.2, height: 1 });
  step(world, use, 1 / 60);
  expect(world.driving).toBe(car);
  expect(actionLabel(car, world)).toBe('Выход перекрыт');
});

test('пробел тормозит даже с газом, после выхода для прыжка нужно новое нажатие', () => {
  const world = createWorld();
  const car = enter(world);
  const input = createInput();
  input.press('KeyW');
  step(world, input.consume(true), 0.5);
  expect(car.speed).toBeGreaterThan(0);
  input.press('Space');
  for (let i = 0; i < 30; i++) step(world, input.consume(true), 1 / 60);
  expect(car.speed).toBe(0);
  input.release('KeyW');
  input.interact();
  step(world, input.consume(true), 1 / 60);
  expect(world.driving).toBeUndefined();
  step(world, input.consume(), 1 / 60);
  expect(world.player).toMatchObject({ grounded: true, verticalSpeed: 0 });
  input.release('Space');
  input.press('Space');
  step(world, input.consume(), 1 / 60);
  expect(world.player.verticalSpeed).toBeGreaterThan(0);
});

test('нельзя перейти со стула сразу за руль', () => {
  const world = createWorld();
  world.player.rest = world.places[0];
  enterCar(world, world.vehicles[0]);
  expect(world.driving).toBeUndefined();
});

test('книгу можно увезти, выйти, вернуть на стол и сбросить режим водителя', () => {
  const world = createWorld();
  const book = world.tables[0].items[0];
  function atTable() {
    Object.assign(world.player, { x: book.x - 1.5, z: book.z, y: 0.01 });
    world.yaw = Math.PI / 2;
    expect(currentTarget(world)).toBe(book);
    step(world, use, 1 / 60);
  }
  atTable();
  const car = enter(world);
  step(world, { ...use, moveZ: 1, interactions: 0 }, 0.6);
  expect(car.x).toBeGreaterThan(car.spawn.x);
  step(world, { ...use, interactions: 0 }, 1.5);
  step(world, use, 1 / 60);
  expect(world.driving).toBeUndefined();
  expect(world.player.held).toBe(book);
  atTable();
  expect(world.player.held).toBeUndefined();
  enter(world);
  resetPlayer(world);
  expect(world.driving).toBeUndefined();
  expect(world.player).toMatchObject(world.map.spawn);
});

test('камера и водитель следуют за машиной при повороте и восстановлении', () => {
  const world = createWorld();
  const car = enter(world);
  const parked = world.vehicles[1];
  const gas = { ...use, interactions: 0, moveX: 1, moveZ: 1 };
  for (let i = 0; i < 60; i++) step(world, gas, 1 / 60);
  expect(car.yaw).toBeGreaterThan(car.spawn.yaw);
  expect(world.yaw).toBeGreaterThan(car.spawn.yaw);
  expect(world.yaw).toBeLessThan(car.yaw);
  expect(world.player).toMatchObject(driverSeat(car));
  expect(parked).toMatchObject(parked.spawn);
  expect(recoverCar(world)).toBe(true);
  expect(car.x).toBeCloseTo(car.spawn.x);
  expect(car.speed).toBe(0);
  expect(world.driving).toBe(car);
  expect(world.player).toMatchObject(driverSeat(car));
  expect(world.yaw).toBe(car.yaw);
  step(world, gas, 0.5);
  expect(car.slipAngle).toBeGreaterThan(0);
  resetPlayer(world);
  expect(car).toMatchObject({ speed: 0, steering: 0, slipAngle: 0 });
});
