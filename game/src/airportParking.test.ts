import { expect, test } from 'vitest';
import { parkingLayout } from './blocks';
import { supportHeight } from './collision';
import { createWorld, currentTarget, step, type World } from './game';
import { airportFront } from './outdoors';
import { localBox } from './structures';
import { exitPoints, syncVehicle } from './vehicles';

const dt = 1 / 60;
const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const interact = { ...idle, interactions: 1 };
const { pitch: bayWidth, centerZ, depth, back } = parkingLayout(airportFront);
const bays = Array.from({ length: airportFront.bays! }, (_, i) => ({
  number: i + 1,
  center: localBox(airportFront)((i + 0.5) * bayWidth - airportFront.width / 2, 0, centerZ, 0, 0, 0),
}));

function aimAtCar(world: World, car: World['vehicles'][number]) {
  world.yaw = Math.atan2(car.x - world.player.x, car.z - world.player.z);
  expect(currentTarget(world)).toBe(car);
}

test.each(bays)('B07: место $number у терминала доступно с авеню для фургона', ({ center }) => {
  const world = createWorld('island');
  const van = world.vehicles.find(car => car.id === 'van-west')!;

  // Фургон стоит на проезжей части напротив места, капотом к терминалу.
  const start = { x: center.x + 8.82, y: 0, z: center.z, yaw: center.yaw + Math.PI };
  Object.assign(van, start, { y: supportHeight(start, world.surfaces) });
  syncVehicle(van, world.surfaces);
  Object.assign(world.player, exitPoints(van)[0]);
  aimAtCar(world, van);
  step(world, interact, dt);
  expect(world.driving).toBe(van);

  for (let frame = 0; frame < 84; frame++) step(world, { ...idle, moveZ: 1 }, dt);
  for (let frame = 0; frame < 60 && van.speed !== 0; frame++) {
    step(world, { ...idle, handbrake: true }, dt);
  }
  expect(van.speed).toBe(0);
  expect(back).toBeLessThan(centerZ);
  expect(Math.abs(van.x - center.x) + van.model.depth / 2).toBeLessThan(depth / 2);
  expect(Math.abs(van.z - center.z) + van.model.width / 2).toBeLessThan(bayWidth / 2);
  expect(van.airborne).toBe(false);

  step(world, interact, dt);
  expect(world.driving).toBeUndefined();
  expect(world.exitBlocked).toBe(false);
  step(world, idle, dt);
  expect(world.player).toMatchObject({ grounded: true, swimming: false });
  aimAtCar(world, van);
  step(world, interact, dt);
  expect(world.driving).toBe(van);

  for (let frame = 0; frame < 102; frame++) step(world, { ...idle, moveZ: -1 }, dt);
  for (let frame = 0; frame < 60 && van.speed !== 0; frame++) {
    step(world, { ...idle, handbrake: true }, dt);
  }
  expect(van.speed).toBe(0);
  expect(van.x).toBeGreaterThan(start.x - 0.2);
  expect(van.z).toBeCloseTo(start.z);
  expect(world.driving).toBe(van);
  expect(world.resets).toBe(0);
});
