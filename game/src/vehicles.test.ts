import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { movePlayer, playerRadius } from './collision';
import { createWorld, currentTarget, step } from './game';
import { buildVehicles } from './vehicleView';
import { createVehicles, driverSeat, exitPoints, syncVehicle } from './vehicles';

test('три машины имеют собственные ID и габариты, пешком нельзя пройти сквозь кузов', () => {
  const vehicles = createVehicles();
  expect(vehicles).toHaveLength(3);
  expect(new Set(vehicles.map(vehicle => vehicle.id)).size).toBe(3);
  expect(new Set(vehicles.map(vehicle => vehicle.color)).size).toBe(3);
  expect(new Set(vehicles.map(vehicle => vehicle.model.depth)).size).toBe(3);
  for (const vehicle of vehicles) {
    const { x, y, z, collider } = vehicle;
    expect(collider).toMatchObject({ width: vehicle.model.width, depth: vehicle.model.depth, height: vehicle.model.height });
    // Все машины стоят поперёк попытки перейти улицу, в пределах проезжей части.
    expect(Math.abs(z) + collider.width / 2).toBeLessThan(3.5);
    const crossing = movePlayer({ x, y, z: z - 2 }, 0, 4, [collider]);
    expect(crossing.z).toBeCloseTo(z - collider.width / 2 - playerRadius);
    const along = movePlayer({ x: x - 3.5, y, z }, 7, 0, [collider]);
    expect(along.x).toBeCloseTo(x - collider.depth / 2 - playerRadius);
  }
});

test('припаркованные машины оставляют проход от тротуара к обоим домам', () => {
  const world = createWorld();
  expect(world.doors).toHaveLength(2);
  for (const door of world.doors) {
    const { z, y } = world.map.spawn;
    const approach = movePlayer({ x: door.x, y, z }, 0, door.z - 1.4 - z, world.walls);
    expect(approach.x).toBeCloseTo(door.x);
    expect(approach.z).toBeCloseTo(door.z - 1.4);
  }
});

test('коллайдер, место водителя и оба выхода следуют за машиной, стартовая поза сохраняется', () => {
  const [vehicle] = createVehicles();
  const { collider, spawn, model } = vehicle;
  Object.assign(vehicle, { x: 15, y: 0.25, z: 7, yaw: Math.PI / 2 });
  syncVehicle(vehicle);

  expect(vehicle.collider).toBe(collider);
  expect(collider).toMatchObject({ x: 15, y: 0.25, z: 7, yaw: Math.PI / 2 });
  expect(spawn).toEqual({ x: 10, y: 0.01, z: -2, yaw: Math.PI / 2 });
  const driver = driverSeat(vehicle);
  expect(driver.x).toBeCloseTo(vehicle.x + model.driver.z);
  expect(driver.y).toBeCloseTo(vehicle.y + model.driver.y);
  expect(driver.z).toBeCloseTo(vehicle.z - model.driver.x);
  expect(driver.yaw).toBe(vehicle.yaw);

  const [left, right] = exitPoints(vehicle);
  expect(left.x).toBeCloseTo(driver.x);
  expect(right.x).toBeCloseTo(driver.x);
  expect(left.y).toBe(vehicle.y);
  expect(right.y).toBe(vehicle.y);
  expect(left.z).toBeGreaterThan(vehicle.z + model.width / 2 + playerRadius);
  expect(right.z).toBeLessThan(vehicle.z - model.width / 2 - playerRadius);
  expect(left.yaw).toBeCloseTo(0);
  expect(right.yaw).toBeCloseTo(Math.PI);
});

const vehicleIds = createVehicles().map(vehicle => vehicle.id);

test.each(vehicleIds)('%s: кузов и колёса строятся по габаритам модели и следуют за позой', id => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const vehicle = createVehicles().find(candidate => candidate.id === id)!;
    Object.assign(vehicle, { x: 0, z: 0, yaw: 0 });
    const sync = buildVehicles(scene, [vehicle]);
    const root = scene.getTransformNodeByName(vehicle.id)!;
    const axles = root.getChildren().filter(node => node.name.startsWith(`${vehicle.id}-axle-`));
    expect(axles).toHaveLength(4);
    expect(root.position.z).toBe(vehicle.z);
    for (const mesh of scene.meshes) {
      mesh.computeWorldMatrix(true);
      const { minimumWorld: min, maximumWorld: max } = mesh.getBoundingInfo().boundingBox;
      expect(Math.max(Math.abs(min.x), Math.abs(max.x))).toBeLessThan(vehicle.model.width / 2 + 0.015);
      expect(Math.max(Math.abs(min.z), Math.abs(max.z))).toBeLessThan(vehicle.model.depth / 2 + 0.015);
      expect(max.y).toBeLessThan(vehicle.y + vehicle.model.height + 0.015);
    }
    for (const axle of axles) {
      const tire = scene.getMeshByName(`${axle.name}-wheel-vehicle-rubber`)!;
      tire.computeWorldMatrix(true);
      expect(tire.getBoundingInfo().boundingBox.minimumWorld.y).toBeCloseTo(vehicle.y);
      const pivot = scene.getTransformNodeByName(axle.name)!;
      expect(Math.abs(pivot.position.x)).toBeCloseTo(vehicle.model.track / 2);
      expect(Math.abs(pivot.position.z)).toBeCloseTo(vehicle.model.wheelbase / 2);
    }

    Object.assign(vehicle, { x: 8, y: 0.12, z: 4, yaw: 0.2, steering: 0.4, wheelAngle: 1.5 });
    sync();
    expect(root.position.asArray()).toEqual([8, 0.12, 4]);
    expect(root.rotation.y).toBe(0.2);
    for (const axle of axles) {
      const pivot = scene.getTransformNodeByName(axle.name)!;
      const roll = scene.getTransformNodeByName(`${axle.name}-wheel`)!;
      expect(pivot.rotation.y).toBe(pivot.position.z > 0 ? 0.4 : 0);
      expect(roll.rotation.x).toBe(1.5);
    }
  } finally {
    engine.dispose();
  }
});

test.each(vehicleIds)('%s: посадка, общий маршрут, парковка и выход', id => {
  const world = createWorld();
  const vehicle = world.vehicles.find(candidate => candidate.id === id)!;
  const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
  const interact = { ...idle, interactions: 1 };
  const dt = 1 / 60;

  Object.assign(world.player, exitPoints(vehicle)[0]);
  world.yaw = Math.atan2(vehicle.x - world.player.x, vehicle.z - world.player.z);
  expect(currentTarget(world)).toBe(vehicle);

  // Для всех трёх моделей начинаем один проезд с середины тестовой улицы.
  Object.assign(vehicle, { x: -5.5, z: 0.50, yaw: Math.PI / 2 });
  syncVehicle(vehicle);
  Object.assign(world.player, exitPoints(vehicle)[0]);
  world.yaw = Math.atan2(vehicle.x - world.player.x, vehicle.z - world.player.z);
  step(world, interact, dt);
  expect(world.driving).toBe(vehicle);

  for (let i = 0; i < 50; i++) step(world, { ...idle, moveZ: 0.8 }, dt);
  for (let i = 0; i < 45; i++) step(world, { ...idle, moveX: -0.45, moveZ: 0.45 }, dt);
  for (let i = 0; i < 55 && vehicle.speed > 0.2; i++) {
    step(world, { ...idle, moveX: 0.55, moveZ: -1 }, dt);
  }
  for (let i = 0; i < 10; i++) step(world, idle, dt);
  expect(vehicle.speed).toBe(0);
  expect(vehicle.x).toBeGreaterThan(0.5);
  expect(vehicle.x).toBeLessThan(3);
  expect(vehicle.z).toBeGreaterThan(0.8);
  expect(vehicle.z).toBeLessThan(2);
  expect(vehicle.collider).toMatchObject({ x: vehicle.x, y: vehicle.y, z: vehicle.z, yaw: vehicle.yaw });
  expect(world.player).toMatchObject(driverSeat(vehicle));

  for (const point of exitPoints(vehicle)) {
    const dx = point.x - vehicle.x;
    const dz = point.z - vehicle.z;
    const lateral = dx * Math.cos(vehicle.yaw) - dz * Math.sin(vehicle.yaw);
    expect(Math.abs(lateral)).toBeCloseTo(vehicle.model.width / 2 + playerRadius + 0.08);
  }
  const exit = exitPoints(vehicle)[0];
  step(world, interact, dt);
  expect(world.driving).toBeUndefined();
  expect(world.player.x).toBeCloseTo(exit.x);
  expect(world.player.z).toBeCloseTo(exit.z);
  expect(world.vehicles.filter(other => other !== vehicle).every(other =>
    other.x === other.spawn.x && other.z === other.spawn.z)).toBe(true);
});
