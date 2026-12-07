import { expect, test } from 'vitest';
import { supportHeight } from './collision';
import { drive, enterCar, leaveCar, recoverCar } from './driving';
import { actionLabel, createWorld, resetPlayer, step } from './game';
import { junctionWalls, rises } from './junctions';
import { localBox, type WallBox } from './structures';
import { advanceVehicle } from './vehicleMotion';
import { createVehicles, syncVehicle, vehiclePoint } from './vehicles';

const surfaces = junctionWalls.filter(wall => wall.surface);
const dt = 1 / 120;

function approach(speed: number, ramp = rises[2]) {
  const [car] = createVehicles();
  const { x, z, yaw } = localBox(ramp)(0, 0, -ramp.depth / 2, 0, 0, 0);
  Object.assign(car, { x, y: 0, z, yaw, speed });
  syncVehicle(car, surfaces);
  return car;
}

test('острый гребень у мастерской на острове — один короткий отрыв и посадка на спуске', () => {
  const world = createWorld('island');
  const [car] = world.vehicles;
  Object.assign(car, { x: 74, z: -16, yaw: 0 });
  syncVehicle(car, world.surfaces);
  enterCar(world, car);
  let takeoffs = 0;
  let peak = 0;
  let duration = 0;
  let landing = 0;
  for (let i = 0; i < 420; i++) {
    const { airborne, verticalSpeed } = car;
    drive(world, 0, 1, dt);
    const ground = supportHeight(car, world.surfaces);
    expect(car.y).toBeGreaterThanOrEqual(ground);
    expect(car.collider.y).toBe(car.y);
    if (airborne && !car.airborne) landing = car.z;
    if (!car.airborne) continue;
    if (!airborne) takeoffs++;
    else expect(car.verticalSpeed).toBeLessThan(verticalSpeed);
    peak = Math.max(peak, car.y - ground);
    duration += dt;
    for (const [i, compression] of car.suspension.entries()) {
      const point = vehiclePoint(car, (i % 2 ? 1 : -1) * car.model.track / 2,
        compression, (i < 2 ? -1 : 1) * car.model.wheelbase / 2);
      expect(point.y).toBeGreaterThanOrEqual(supportHeight(point, world.surfaces) - 1e-6);
    }
  }
  expect(takeoffs).toBe(1);
  expect(peak).toBeGreaterThan(0.3);
  expect(peak).toBeLessThan(0.75);
  expect(duration).toBeGreaterThan(0.2);
  expect(duration).toBeLessThan(0.45);
  expect(landing).toBeGreaterThan(10);
  expect(landing).toBeLessThan(17);
  expect(car).toMatchObject({ speed: 16, airborne: false, verticalSpeed: 0 });
});

test('медленно на резком гребне и быстро за банком и на бордюре колёса остаются на земле', () => {
  for (const ramp of rises) {
    const car = approach(ramp.height === 3.5 ? 16 : 8, ramp);
    for (let i = 0; i < (ramp.depth + 8) / car.speed / dt; i++) {
      advanceVehicle(car, 0, 1e-8, dt, junctionWalls, surfaces, 1000);
      expect(car.airborne).toBe(false);
    }
  }
  const [car] = createVehicles();
  const curb: WallBox = { ...localBox(car)(0, -car.y, 2, 8, 0.2, 0.5), surface: 'flat' };
  car.speed = 16;
  for (let i = 0; i < 40; i++) {
    advanceVehicle(car, 0, 1, dt, [curb], [curb], 1000);
    expect(car.airborne).toBe(false);
  }
});

test('траектории через вершину при 30, 60 и 120 кадрах/с совпадают в обе стороны', () => {
  for (const ramp of rises.slice(2)) {
    function trajectory(fps: number) {
      const car = approach(16, ramp);
      const points = [];
      for (let i = 1; i <= fps * 2; i++) {
        advanceVehicle(car, 0, 1, 1 / fps, junctionWalls, surfaces, 1000);
        if (i % (fps / 30) === 0) {
          const { x, y, z, pitch, lift, airborne } = car;
          points.push({ x, y, z, pitch, lift, airborne });
        }
      }
      expect(points.some(point => point.airborne)).toBe(true);
      return points;
    }
    const reference = trajectory(120);
    expect(trajectory(30)).toEqual(reference);
    expect(trajectory(60)).toEqual(reference);
  }
});

function flyingCar() {
  const car = approach(14);
  advanceVehicle(car, 0, 1e-8, 1.1, junctionWalls, surfaces, 1000);
  expect(car.airborne).toBe(true);
  return car;
}

test('в полёте газ, накат, тормоз, ручник и руль не меняют скорость и курс', () => {
  for (const throttle of [1, 0, -1]) for (const brake of [true, false]) {
    const car = flyingCar();
    const { speed, yaw, x, z } = car;
    advanceVehicle(car, 1, throttle, 0.15, junctionWalls, surfaces, 1000, undefined, brake);
    expect(car).toMatchObject({ airborne: true, speed, yaw, x, steering: 0, slipAngle: 0 });
    expect(car.z - z).toBeCloseTo(speed * 0.15);
  }
});

test('после удара о стену в полёте машина опускается на месте и может отъехать', () => {
  const car = flyingCar();
  const wall = localBox(car)(0, -2, car.model.depth / 2 + 1, 10, 5, 0.01);
  const walls = [...junctionWalls, wall];
  advanceVehicle(car, 0, 1, 0.08, walls, surfaces, 1000);
  expect(car).toMatchObject({ speed: 0, airborne: true });
  const stopped = car.z;
  expect(stopped + car.model.depth / 2).toBeLessThan(wall.z);
  advanceVehicle(car, 0, 0, 0.5, walls, surfaces, 1000);
  expect(car).toMatchObject({ z: stopped, airborne: false, verticalSpeed: 0 });
  expect(car.y).toBeCloseTo(supportHeight(car, surfaces));
  advanceVehicle(car, 0, -1, 0.25, walls, surfaces, 1000);
  expect(car.z).toBeLessThan(stopped);
});

test('удержание выхода в прыжке не меняет полёт, машина тормозит и высаживает после посадки', () => {
  const world = createWorld('island');
  const [car] = world.vehicles;
  Object.assign(car, { x: 74, y: 0, z: -7, yaw: 0, speed: 14 });
  syncVehicle(car, world.surfaces);
  enterCar(world, car);
  drive(world, 0, 1e-8, 1.1);
  const held = { moveX: 1, moveZ: 1, look: 0, tilt: 0, interactions: 1, exitHeld: true };
  step(world, held, 0.1);
  expect(car.airborne).toBe(true);
  expect(car.speed).toBeCloseTo(14);
  expect(actionLabel(car, world)).toBe('Ждём посадки…');
  step(world, { ...held, interactions: 0 }, 0.4);
  expect(car.airborne).toBe(false);
  expect(car.speed).toBeGreaterThan(0);
  expect(car.speed).toBeLessThan(14);
  expect(world.driving).toBe(car);
  step(world, { ...held, interactions: 0 }, 1.2);
  expect(car.speed).toBe(0);
  expect(world.driving).toBeUndefined();
});

test('сброс игрока и восстановление машины отменяют выход в полёте и возвращают её на землю', () => {
  for (const recover of [true, false]) {
    const world = createWorld('island');
    const [car] = world.vehicles;
    Object.assign(car, { x: 74, y: 0, z: -7, yaw: 0, speed: 14 });
    syncVehicle(car, world.surfaces);
    enterCar(world, car);
    drive(world, 0, 1e-8, 1.1);
    expect(car.airborne).toBe(true);
    car.speed = 0;
    leaveCar(world);
    expect(world.driving).toBe(car);
    expect(actionLabel(car, world)).toBe('Ждём посадки…');
    if (recover) {
      expect(recoverCar(world)).toBe(true);
      expect(car).toMatchObject({ x: car.spawn.x, z: car.spawn.z });
    } else {
      resetPlayer(world);
      expect(world.driving).toBeUndefined();
      expect(car.z).toBeCloseTo(8.4);
    }
    expect(world.carExitRequested).toBe(false);
    expect(car).toMatchObject({ airborne: false, speed: 0, verticalSpeed: 0 });
    expect(car.y).toBeCloseTo(supportHeight(car, world.surfaces));
    expect(car.collider.y).toBe(car.y);
  }
});
