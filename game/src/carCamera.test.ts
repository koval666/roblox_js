import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { expect, test } from 'vitest';
import { followCar } from './carCamera';
import { enterCar, leaveCar } from './driving';
import { createWorld, step } from './game';
import { localBox } from './structures';
import { createView } from './view';

function setup() {
  const world = createWorld();
  const car = world.vehicles[0];
  enterCar(world, car);
  return { world, car };
}

test('при смене вида камера остаётся между машиной и стеной', () => {
  const { world, car } = setup();
  const box = localBox(car);
  world.walls.push(box(0, 0, -4, 24, 8, 0.2), box(0, 0, 4, 24, 8, 0.2));
  const engine = new NullEngine();
  try {
    const { scene, sync } = createView(engine, world);
    car.speed = -3;
    for (let i = 0; i < 120; ++i) {
      followCar(world, false, 1 / 60);
      sync();
      const { x, z } = scene.activeCamera!.position;
      const longitudinal = (x - car.x) * Math.sin(car.yaw) + (z - car.z) * Math.cos(car.yaw);
      expect(Math.abs(longitudinal)).toBeLessThan(3.91);
    }
  } finally {
    engine.dispose();
  }
});

test.each([30, 60, 120])('камера не мечется при парковке и смотрит по ходу движения, %i кадров/с', fps => {
  const { world, car } = setup();
  function hold(speed: number, duration: number) {
    car.speed = speed;
    for (let i = 0; i < Math.round(fps * duration); ++i) {
      const before = world.yaw;
      followCar(world, false, 1 / fps);
      expect(Math.abs(world.yaw - before)).toBeLessThanOrEqual(4.2 / fps + 1e-8);
    }
  }
  hold(-0.6, 1);
  hold(-3, 0.3);
  hold(0, 0.2);
  expect(world.yaw).toBe(car.yaw);
  hold(-3, 2.4);
  expect(Math.cos(world.yaw - car.yaw)).toBeCloseTo(-1, 5);
  hold(0, 0.6);
  hold(1, 0.1);
  hold(-0.2, 0.6);
  expect(world.carCamera.rearView).toBe(true);
  hold(4, 2);
  expect(Math.cos(world.yaw - car.yaw)).toBeCloseTo(1, 5);
});

test('ручной обзор имеет приоритет и плавно возвращается после последнего движения', () => {
  const { world, car } = setup();
  const idle = { moveX: 0, moveZ: 0, interactions: 0, look: 0, tilt: 0 };
  step(world, { ...idle, look: 1 }, 1 / 60);
  step(world, idle, 1.5);
  step(world, { ...idle, tilt: 0.3 }, 1 / 60);
  step(world, idle, 1.5);
  expect(world.yaw).toBeCloseTo(car.yaw + 1);
  expect(world.pitch).toBeCloseTo(0.62);
  step(world, idle, 0.2);
  expect(world.yaw).toBeGreaterThan(car.yaw);
  expect(world.yaw).toBeLessThan(car.yaw + 1);
  step(world, idle, 2);
  expect(world.yaw).toBeCloseTo(car.yaw);
  expect(world.pitch).toBeCloseTo(0.32);
});

test('обзор назад не перехватывает камеру у игрока и сбрасывается при новой посадке', () => {
  const { world, car } = setup();
  car.speed = -4;
  followCar(world, true, 0.5);
  followCar(world, false, 1);
  expect(world.yaw).toBe(car.yaw);
  expect(world.carCamera.rearView).toBe(true);
  car.speed = 0;
  leaveCar(world);
  expect(world.driving).toBeUndefined();
  enterCar(world, car);
  expect(world.carCamera).toEqual({ rearView: false, directionTime: 0, manualTime: 0, stoppedTime: 0 });
});

test('после долгой остановки за машиной восстанавливается обычный вид', () => {
  const { world, car } = setup();
  car.speed = -3;
  for (let i = 0; i < 150; ++i) followCar(world, false, 1 / 60);
  expect(world.carCamera.rearView).toBe(true);
  car.speed = 0;
  for (let i = 0; i < 270; ++i) followCar(world, false, 1 / 60);
  expect(Math.cos(world.yaw - car.yaw)).toBeCloseTo(1, 5);
});
