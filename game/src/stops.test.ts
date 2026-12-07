import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { movePlayer } from './collision';
import { recoverCar } from './driving';
import { createWorld, currentTarget, step } from './game';
import { ambulanceSpawn, busStops, stopWalls } from './stops';
import { buildVehicles } from './vehicleView';
import { ambulance, exitPoints } from './vehicles';
import { buildStops } from './stopsView';
import { localBox } from './structures';
import { walkAndSwim } from './swim';

const island = createWorld('island');
const interact = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 };

test.each(busStops)('$shelter.id: под навесом можно сесть, встать и пройти насквозь', ({ shelter, bench }) => {
  const world = createWorld('island');
  const front = localBox(bench.collider)(0, 0, 1.5, 0, 0, 0);
  Object.assign(world.player, front);
  world.yaw = bench.yaw + Math.PI;
  expect(currentTarget(world)).toBe(bench);
  step(world, interact, 0);
  expect(world.player.rest).toBe(bench);
  step(world, interact, 0);
  expect(world.player.rest).toBeUndefined();
  const frontDistance = (world.player.x - bench.x) * Math.sin(bench.yaw)
    + (world.player.z - bench.z) * Math.cos(bench.yaw);
  expect(frontDistance).toBeGreaterThan(0.9);

  const at = localBox(shelter);
  const start = at(0, 0, -1.8, 0, 0, 0);
  const end = at(0, 0, 1.8, 0, 0, 0);
  const sin = Math.sin(shelter.yaw);
  const cos = Math.cos(shelter.yaw);
  const walker = { ...start, grounded: true, swimming: false, verticalSpeed: 0 };
  const there = walkAndSwim(walker, sin, cos, world.walls, world.surfaces, 0.9);
  expect(there.x).toBeCloseTo(end.x);
  expect(there.z).toBeCloseTo(end.z);
  expect(there.swimming).toBe(false);
  const back = walkAndSwim(there, -sin, -cos, world.walls, world.surfaces, 0.9);
  expect(back.x).toBeCloseTo(start.x);
  expect(back.z).toBeCloseTo(start.z);
});

test('уличные элементы зарегистрированы в островном мире', () => {
  expect(busStops).toHaveLength(4);
  expect(stopWalls.every(wall => island.walls.includes(wall))).toBe(true);
  const street = createWorld('street');
  expect(stopWalls.every(wall => !street.walls.includes(wall))).toBe(true);
  expect(street.vehicles.some(car => car.model === ambulance)).toBe(false);
  expect(island.vehicles.filter(car => car.model === ambulance)).toHaveLength(1);
});

test('скорая выезжает с площадки, тормозит, сдаёт назад и возвращается после повторной посадки', () => {
  const world = createWorld('island');
  const car = world.vehicles.find(car => car.model === ambulance)!;
  expect(car.spawn).toEqual(ambulanceSpawn);
  expect(world.walls.filter(wall => wall === car.collider)).toHaveLength(1);
  Object.assign(world.player, exitPoints(car)[1]);
  function enter() {
    world.yaw = Math.atan2(car.x - world.player.x, car.z - world.player.z);
    expect(currentTarget(world)).toBe(car);
    step(world, interact, 0);
    expect(world.driving).toBe(car);
  }
  function drive(moveZ: number, seconds: number, handbrake = false) {
    step(world, { ...interact, interactions: 0, moveZ, handbrake }, seconds);
  }
  enter();
  drive(1, 1.6);
  expect(car.x).toBeGreaterThan(22);
  drive(-1, 0.8);
  expect(car.speed).toBe(0);
  const stopped = car.x;
  drive(-1, 0.5);
  expect(car.speed).toBeLessThan(0);
  expect(car.x).toBeLessThan(stopped);
  drive(0, 0.4, true);
  step(world, interact, 0);
  expect(world.driving).toBeUndefined();
  const across = movePlayer({ ...car.spawn, z: car.spawn.z - 2 }, 0, 4, world.walls);
  expect(across.z).toBeCloseTo(car.spawn.z + 2);
  enter();
  expect(recoverCar(world)).toBe(true);
  expect(car.collider.x).toBeCloseTo(car.spawn.x);
  expect(car.collider.z).toBeCloseTo(car.spawn.z);
  expect(movePlayer({ x: 19, y: 0, z: 68 }, -7, 0, world.walls).x).toBeCloseTo(12);
  expect(movePlayer({ x: 19, y: 0, z: 77 }, -7, 0, world.walls).x).toBeCloseTo(12);
  // Даже если занят весь ряд, запасные места перед дверями использовать нельзя.
  drive(1, 1.6);
  const before = car.x;
  world.walls.push({ ...car.spawn, width: 2.2, depth: 28, height: 2 });
  expect(recoverCar(world)).toBe(false);
  expect(car.x).toBe(before);
});

test('на стоящей скорой можно запрыгнуть с капота на кабину и кузов', () => {
  const world = createWorld('island');
  const car = world.vehicles.find(car => car.model === ambulance)!;
  const { player } = world;
  Object.assign(player, { x: car.x + 3, y: 0, z: car.z });
  world.yaw = car.yaw;
  for (const [target, height] of [[2.2, 1.05], [1.4, 1.86], [0, 2.46]]) {
    for (let i = 0; i < 60; i++) {
      const moveZ = player.x > car.x + target ? -1 : 0;
      step(world, { ...interact, interactions: 0, moveZ, jump: !i }, 1 / 60);
      if (player.grounded) break;
    }
    expect(player.grounded).toBe(true);
    expect(player.y).toBeCloseTo(car.y + height);
  }
});

test('площадка остаётся на месте, кузов и тень скорой следуют за машиной', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    new FreeCamera('test', new Vector3(0, 8, 0), scene);
    buildStops(scene);
    CreateGround('ground', { width: 200, height: 200 }, scene).material = scene.defaultMaterial;
    const world = createWorld('island');
    const car = world.vehicles.find(car => car.model === ambulance)!;
    const sync = buildVehicles(scene, [car], world.surfaces);
    const body = scene.getMeshByName('vehicle-' + car.id + '-body')!;
    const shade = scene.getMeshByName(car.id + '-shade')!;
    car.x += 8;
    sync();
    scene.render();
    expect(body.getAbsolutePosition().x).toBeCloseTo(car.x);
    expect(shade.getBoundingInfo().boundingBox.centerWorld.x).toBeCloseTo(car.x);
    for (const id of [...busStops.map(({ shelter }) => shelter.id), 'town-hospital-ambulance', 'town-plaza-parking']) {
      const mesh = scene.getMeshByName(`${id}-details`);
      expect(mesh?.isWorldMatrixFrozen).toBe(true);
      expect(mesh?.isPickable).toBe(false);
    }
  } finally {
    engine.dispose();
  }
});
