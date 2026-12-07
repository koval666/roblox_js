import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { expect, test } from 'vitest';
import { followVehicle } from './chaseCamera';
import { enterCar, leaveCar } from './driving';
import { enterHelicopter, leaveHelicopter } from './helicopters';
import { recoverFlight } from './flight';
import { createWorld, step } from './game';
import { localBox } from './structures';
import { createView } from './view';

function setup() {
  const world = createWorld();
  const car = world.vehicles[0];
  enterCar(world, car);
  return { world, car };
}

test.each([30, 60, 120])('камера обоих вертолётов плавно следует за курсом при %i кадрах/с', fps => {
  const world = createWorld('island');
  const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
  for (const h of world.helicopters) {
    enterHelicopter(world, h);
    expect(world.piloting).toBe(h);
    const simulate = (duration: number, actions: Partial<typeof idle> & { lift?: number } = {}) => {
      for (let i = 0; i < Math.round(duration * fps); i++) {
        const before = world.yaw;
        step(world, { ...idle, ...actions }, 1 / fps);
        expect(Math.abs(world.yaw - before)).toBeLessThanOrEqual(4.2 / fps + 1e-8);
      }
    };
    simulate(1, { lift: 1, moveX: 1 });
    expect(h.yaw - world.yaw).toBeGreaterThan(0.1);
    expect(world.chaseCamera.rearView).toBe(false);
    step(world, { ...idle, look: 1, tilt: 0.2 }, 1 / fps);
    const manual = world.yaw;
    simulate(1, { moveX: -1 });
    expect(world.yaw).toBe(manual);
    expect(world.pitch).toBeCloseTo(0.52);
    simulate(2.5);
    expect(world.yaw).toBeCloseTo(h.yaw);
    expect(world.pitch).toBeCloseTo(0.32);
    simulate(0.1, { moveZ: -1 });
    simulate(0.5);
    expect(world.chaseCamera.rearView).toBe(false);
    simulate(0.8, { moveZ: -1 });
    simulate(1.4);
    expect(Math.cos(world.yaw - h.yaw)).toBeCloseTo(-1, 3);
    simulate(1.6, { moveZ: 1 });
    expect(Math.cos(world.yaw - h.yaw)).toBeCloseTo(1, 3);
    step(world, { ...idle, look: 0.5 }, 1 / fps);
    expect(recoverFlight(world)).toBe(true);
    expect(world.chaseCamera.manualTime).toBe(0);
    expect(world.yaw).toBe(h.yaw);
    leaveHelicopter(world);
    expect(world.piloting).toBeUndefined();
    const onFoot = world.yaw;
    step(world, idle, 1 / fps);
    expect(world.yaw).toBe(onFoot);
  }
});

test('при смене вида камера остаётся между машиной и стеной', () => {
  const { world, car } = setup();
  const box = localBox(car);
  world.walls.push(box(0, 0, -4, 24, 8, 0.2), box(0, 0, 4, 24, 8, 0.2));
  const engine = new NullEngine();
  try {
    const { scene, sync } = createView(engine, world);
    car.speed = -3;
    for (let i = 0; i < 120; ++i) {
      followVehicle(world, false, 1 / 60);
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
      followVehicle(world, false, 1 / fps);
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
  expect(world.chaseCamera.rearView).toBe(true);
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
  followVehicle(world, true, 0.5);
  followVehicle(world, false, 1);
  expect(world.yaw).toBe(car.yaw);
  expect(world.chaseCamera.rearView).toBe(true);
  car.speed = 0;
  leaveCar(world);
  expect(world.driving).toBeUndefined();
  enterCar(world, car);
  expect(world.chaseCamera).toEqual({ rearView: false, directionTime: 0, manualTime: 0, stoppedTime: 0 });
});

test('после долгой остановки за машиной восстанавливается обычный вид', () => {
  const { world, car } = setup();
  car.speed = -3;
  for (let i = 0; i < 150; ++i) followVehicle(world, false, 1 / 60);
  expect(world.chaseCamera.rearView).toBe(true);
  car.speed = 0;
  for (let i = 0; i < 270; ++i) followVehicle(world, false, 1 / 60);
  expect(Math.cos(world.yaw - car.yaw)).toBeCloseTo(1, 5);
});
