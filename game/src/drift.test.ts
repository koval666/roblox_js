import { expect, test } from 'vitest';
import { createInput } from './input';
import { localBox } from './structures';
import { advanceVehicle, recoverVehicle } from './vehicleMotion';
import { createVehicles, type Vehicle } from './vehicles';

function drive(car: Vehicle, steer: number, gas: number, seconds: number) {
  advanceVehicle(car, steer, gas, seconds, [], [], 1000);
}

test.each([
  ['KeyA', 'KeyW', -1], ['KeyD', 'KeyW', 1],
  ['left', 'gas', -1], ['right', 'gas', 1],
] as const)('старт с вывернутым рулём (%s + %s) уводит заднюю ось наружу', (key, gas, side) => {
  const input = createInput();
  input.press(key);
  const parked = input.consume(true);
  input.press(gas);
  const start = input.consume(true);
  for (const car of createVehicles()) {
    drive(car, parked.moveX, parked.moveZ, 1);
    expect(car).toMatchObject({ ...car.spawn, slipAngle: 0 });
    drive(car, start.moveX, start.moveZ, 0.5);
    const { yaw, x, z } = car.spawn;
    const center = (car.x - x) * Math.cos(yaw) - (car.z - z) * Math.sin(yaw);
    const axle = Math.sin(car.yaw - yaw) * car.model.wheelbase / 2;
    expect(side * (center + axle)).toBeGreaterThan(0.2);
    const outward = -side * (center - axle);
    expect(outward).toBeGreaterThan(0.375);
    expect(outward).toBeLessThan(0.42);
    expect(side * car.slipAngle).toBeGreaterThan(0.2);
    drive(car, start.moveX, start.moveZ, 0.25);
    expect(side * car.slipAngle).toBeGreaterThan(0.16);
    drive(car, start.moveX, start.moveZ, 2.25);
    expect(car.speed).toBe(16);
    expect(Math.abs(car.slipAngle)).toBeLessThan(0.0001);
  }
});

test.each([[0, 1], [1, 0], [1, 1]])('плавное восстановление сцепления (руль %s, газ %s)', (steer, gas) => {
  const [car] = createVehicles();
  const dt = 1 / 120;
  for (let i = 0; i < 60; i++) {
    const previous = car.slipAngle;
    drive(car, 1, 1, dt);
    expect(Math.abs(car.slipAngle - previous)).toBeLessThan(0.012);
  }
  expect(car.slipAngle).toBeGreaterThan(0.15);
  for (let i = 0; i < 120; i++) {
    const previous = car.slipAngle;
    drive(car, steer, gas, dt);
    expect(car.slipAngle).toBeLessThanOrEqual(previous);
    expect(previous - car.slipAngle).toBeLessThan(0.01);
  }
  expect(Math.abs(car.slipAngle)).toBeLessThan(0.015);
});

test('с прямым рулём и задним ходом заноса нет, на скорости машина держит дугу', () => {
  const [car, reverse] = createVehicles();
  drive(reverse, 1, -1, 1);
  expect(reverse.slipAngle).toBe(0);
  drive(car, -1, 0, 1);
  drive(car, 0, 1, 3);
  expect(car).toMatchObject({ yaw: car.spawn.yaw, speed: 16, slipAngle: 0 });
  expect(car.z).toBeCloseTo(car.spawn.z);
  const { x, z, yaw } = car;
  drive(car, 1, 1, 1);
  const radius = car.model.wheelbase / Math.tan(car.steering);
  expect(car.yaw - yaw).toBeCloseTo(16 / radius, 4);
  expect(car.x - x).toBeCloseTo(radius * Math.sin(16 / radius), 3);
  expect(car.z - z).toBeCloseTo(radius * (Math.cos(16 / radius) - 1), 3);
});

test.each([30, 60, 120])('при заносе задний угол скользит по стене при %s кадрах/с', fps => {
  const [car] = createVehicles();
  const wall = localBox(car)(-1.5, 0, 0, 0.02, 2, 10);
  let edge = 0;
  for (let i = 0; i < fps / 2; i++) {
    const x = car.x;
    advanceVehicle(car, 1, 1, 1 / fps, [wall], [], 120);
    edge = car.z + (Math.abs(Math.sin(car.yaw)) * car.model.width
      + Math.abs(Math.cos(car.yaw)) * car.model.depth) / 2;
    expect(edge).toBeLessThanOrEqual(wall.z - wall.width / 2);
    expect(car.x).toBeGreaterThan(x);
  }
  expect(edge).toBeGreaterThan(wall.z - 0.05);
  expect(car.speed).toBeGreaterThan(2);
  expect(car.speed).toBeLessThan(3);
  expect(car.slipAngle).toBeGreaterThan(0.15);
  drive(car, 0, 0, 1);
  expect(car).toMatchObject({ speed: 0, slipAngle: 0 });
  drive(car, 1, 1, 0.5);
  expect(car.slipAngle).toBeGreaterThan(0.15);
  expect(recoverVehicle(car, [], [], 120)).toBe(true);
  expect(car).toMatchObject({ x: car.spawn.x, z: car.spawn.z, speed: 0, steering: 0, slipAngle: 0 });
});

test('старт и выход из заноса одинаковы при 30, 60 и 120 кадрах в секунду', () => {
  function route(fps: number) {
    const [car] = createVehicles();
    const path = [];
    for (let i = 0; i < fps * 2; i++) {
      drive(car, i < fps / 2 ? 1 : 0, 1, 1 / fps);
      if ((i + 1) % (fps / 30) === 0) path.push({ ...car.collider, slip: car.slipAngle });
    }
    return path;
  }
  expect(route(30)).toEqual(route(60));
  expect(route(120)).toEqual(route(60));
});
