import { expect, test } from 'vitest';
import { localBox, type WallBox } from './structures';
import { advanceVehicle } from './vehicleMotion';
import { createVehicles, type Vehicle } from './vehicles';

function brake(car: Vehicle, steer: number, seconds: number, throttle = 0) {
  advanceVehicle(car, steer, throttle, seconds, [], [], 1000, undefined, true);
}

test.each([-1, 1])('ручник тормозит по прямой до нуля и не меняет направление хода (%i)', direction => {
  for (const car of createVehicles()) {
    car.speed = 6 * direction;
    brake(car, 0, 0.25, direction);
    expect(car.speed * direction).toBeGreaterThan(0);
    expect(car.speed * direction).toBeLessThan(5);
    brake(car, 0, 1, direction);
    expect(car).toMatchObject({ yaw: car.spawn.yaw, speed: 0, slipAngle: 0 });
    expect(car.z).toBeCloseTo(car.spawn.z);
    advanceVehicle(car, 0, direction, 0.25, [], [], 1000);
    expect(car.speed * direction).toBeGreaterThan(0);
  }
});

test('после торможения на подъёме ручник удерживает машину даже с газом и поворотом', () => {
  const [car] = createVehicles();
  const hill: WallBox = { ...localBox(car)(0, -car.y, 12, 10, 3, 24), surface: 'ramp' };
  car.speed = 10;
  advanceVehicle(car, 0, 0, 1, [hill], [hill], 120, undefined, true);
  expect(car.y).toBeGreaterThan(0.3);
  expect(car.speed).toBe(0);
  const stopped = { ...car.collider };
  advanceVehicle(car, 1, 1, 2, [hill], [hill], 120, undefined, true);
  expect(car.collider).toEqual(stopped);
  expect(car).toMatchObject({ speed: 0, slipAngle: 0 });
});

test.each([-1, 1])('ручник усиливает поворот (%i), контрруление гасит занос', side => {
  const [car] = createVehicles();
  const [normal] = createVehicles();
  car.speed = normal.speed = 12;
  brake(car, side, 0.3);
  advanceVehicle(normal, side, 0, 0.3, [], [], 1000);
  expect(side * (car.yaw - normal.yaw)).toBeGreaterThan(0.1);
  expect(side * car.slipAngle).toBeGreaterThan(0.15);
  const yaw = car.yaw;
  brake(car, -side, 0.25);
  expect(side * car.slipAngle).toBeLessThan(0);
  expect(side * (car.yaw - yaw)).toBeLessThan(0);
});

test('после отпускания ручника сцепление возвращается постепенно', () => {
  const [car] = createVehicles();
  car.speed = 12;
  brake(car, 1, 0.3, 1);
  expect(car.slipAngle).toBeGreaterThan(0.15);
  for (let i = 0; i < 120; i++) {
    const before = car.slipAngle;
    advanceVehicle(car, 1, 1, 1 / 120, [], [], 1000);
    expect(car.slipAngle).toBeLessThan(before);
    expect(before - car.slipAngle).toBeLessThan(0.01);
  }
  expect(car.slipAngle).toBeLessThan(0.002);
});
