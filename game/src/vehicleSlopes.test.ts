import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { playerRadius, supportHeight } from './collision';
import { enterCar, leaveCar } from './driving';
import { createWorld, step } from './game';
import { junctionWalls, rises } from './junctions';
import { localBox } from './structures';
import { advanceVehicle } from './vehicleMotion';
import { buildVehicles } from './vehicleView';
import { createVehicles, driverSeat, syncVehicle, vehiclePoint } from './vehicles';
import { createView } from './view';

const ids = createVehicles().map(car => car.id);
const dt = 1 / 60;
const surfaces = junctionWalls.filter(wall => wall.surface);

test.each(ids)('%s — оба подъёма в обе стороны, прямо и наискосок', id => {
  const car = createVehicles().find(car => car.id === id)!;
  for (const ramp of rises) for (const angle of [0, 0.12]) {
    const start = localBox(ramp)(-ramp.depth * Math.tan(angle), 0, -ramp.depth / 2 - 2, 0, 0, 0);
    Object.assign(car, { x: start.x, y: 0, z: start.z, yaw: ramp.yaw + angle, speed: 4 });
    syncVehicle(car, surfaces);
    let up = 0;
    let down = 0;
    let roll = 0;
    let change = 0;
    const other = rises.find(candidate => candidate !== ramp && candidate.height === ramp.height)!;
    const run = ramp.depth + other.depth + 4;
    for (let t = 0; t < run / Math.cos(angle) / 4; t += dt) {
      const pitch = car.pitch;
      advanceVehicle(car, 0, 1e-8, dt, junctionWalls, surfaces, 1000);
      change = Math.max(change, Math.abs(car.pitch - pitch));
      up = Math.max(up, car.pitch);
      down = Math.min(down, car.pitch);
      roll = Math.max(roll, Math.abs(car.roll));
    }
    expect(car.speed).toBeCloseTo(4);
    expect(up).toBeCloseTo(Math.atan(ramp.height * Math.cos(angle) / ramp.depth));
    expect(down).toBeCloseTo(-Math.atan(other.height * Math.cos(angle) / other.depth));
    if (angle) expect(roll).toBeGreaterThan(0.015);
    else expect(roll).toBeCloseTo(0);
    expect(change).toBeLessThan(0.02);
    expect(car.y).toBeCloseTo(0);
    expect(car.pitch).toBeCloseTo(0);
    expect(car.roll).toBeCloseTo(0);
    expect(car.lift).toBeCloseTo(0);
  }
});

test.each(ids)('%s — все шины касаются плоскости дороги, водитель совпадает с местом в салоне', id => {
  const car = createVehicles().find(car => car.id === id)!;
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const sync = buildVehicles(scene, [car]);
    for (const ramp of rises) for (const angle of [0, 0.6, Math.PI, -0.6]) {
      Object.assign(car, { x: ramp.x, y: ramp.height / 2, z: ramp.z, yaw: ramp.yaw + angle });
      syncVehicle(car, surfaces);
      sync();
      const root = scene.getTransformNodeByName(id)!;
      const { driver, wheelRadius } = car.model;
      const seat = Vector3.TransformCoordinates(new Vector3(driver.x, driver.y, driver.z), root.computeWorldMatrix(true));
      for (const key of ['x', 'y', 'z'] as const) expect(seat[key]).toBeCloseTo(driverSeat(car)[key], 5);
      for (const axle of [-1, 1]) for (const side of [-1, 1]) {
        const pivot = scene.getTransformNodeByName(`${id}-axle-${axle}-${side}`)!;
        const contact = Vector3.TransformCoordinates(new Vector3(0, -wheelRadius, 0), pivot.computeWorldMatrix(true));
        expect(contact.y).toBeCloseTo(supportHeight({ x: contact.x, y: Infinity, z: contact.z }, surfaces), 5);
      }
    }
  } finally {
    engine.dispose();
  }
});

test.each(ids)('%s — выход на склоне, прыжок на капот и шаги вверх по нему', id => {
  const world = createWorld('island');
  const car = world.vehicles.find(car => car.id === id)!;
  const { player } = world;
  const { depth, cabin } = car.model;
  const ramp = rises[0];
  Object.assign(car, { x: ramp.x, y: ramp.height / 2, z: ramp.z, yaw: ramp.yaw + 0.22 });
  syncVehicle(car, world.surfaces);
  enterCar(world, car);
  leaveCar(world);
  expect(world.driving).toBeUndefined();
  expect(player.y).toBeCloseTo(supportHeight({ ...player, y: Infinity }, [ramp]));
  const start = localBox(car)(0, 0, depth / 2 + playerRadius + 0.03, 0, 0, 0);
  Object.assign(player, { x: start.x, z: start.z, y: supportHeight({ ...start, y: Infinity }, [ramp]) });
  world.yaw = car.yaw;
  const destination = (depth / 2 + cabin.frontBase) / 2 - Math.sin(car.pitch) * cabin.beltHeight;
  const along = () => (player.x - car.x) * Math.sin(car.yaw) + (player.z - car.z) * Math.cos(car.yaw);
  function move(moveZ: number, jump = false) {
    step(world, { moveX: 0, moveZ, jump, look: 0, tilt: 0, interactions: 0 }, dt);
  }
  for (let i = 0; i < 60; i++) move(along() > destination ? -1 : 0, i === 0);
  const height = () => supportHeight({ ...player, y: Infinity }, [ramp])
    + cabin.beltHeight * Math.hypot(1, ramp.height / ramp.depth);
  expect(player.grounded).toBe(true);
  expect(player.y).toBeCloseTo(height());
  const before = player.y;
  for (let i = 0; i < 3; i++) move(1);
  expect(player.y).toBeGreaterThan(before);
  expect(player.y).toBeCloseTo(height());
  expect(player.grounded).toBe(true);
});

test('камера следует за кузовом на подъёме и при взгляде назад сохраняет горизонт', () => {
  const world = createWorld();
  const [car] = world.vehicles;
  const ramp = { ...rises[0], x: 23, z: 32 };
  world.walls.push(ramp);
  Object.assign(car, { x: ramp.x, y: ramp.height / 2, z: ramp.z, yaw: ramp.yaw });
  syncVehicle(car, [ramp]);
  enterCar(world, car);
  const engine = new NullEngine();
  try {
    const { scene, sync } = createView(engine, world);
    const camera = scene.activeCamera!;
    const target = vehiclePoint(car, 0, 1, 0);
    const level = target.y + 8.2 * Math.sin(world.pitch);
    expect(camera.position.y).toBeLessThan(level);
    world.yaw += Math.PI;
    sync();
    expect(camera.position.y).toBeGreaterThan(level);
    expect(camera.upVector.asArray()).toEqual([0, 1, 0]);
    const foot = localBox(ramp)(0, 0, -ramp.depth / 2, 0, 0, 0);
    Object.assign(car, { x: foot.x, z: foot.z, y: 0 });
    syncVehicle(car, [ramp]);
    world.yaw = car.yaw;
    world.pitch = -0.08;
    sync();
    expect(camera.position.y).toBeCloseTo(0.2);
  } finally {
    engine.dispose();
  }
});
