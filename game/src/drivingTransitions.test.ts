import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { expect, test } from 'vitest';
import { recoverCar } from './driving';
import { actionLabel, createWorld, currentTarget, resetPlayer, step } from './game';
import { driverSeat, exitPoints, syncVehicle } from './vehicles';
import { createView } from './view';

const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const use = { ...idle, interactions: 1 };

test('из дома с книгой до машины и обратно через открытую дверь', () => {
  const world = createWorld();
  const { player } = world;
  const [door] = world.doors;
  const [book] = world.tables[0].items;
  const [car] = world.vehicles;

  function walkTo(x: number, z: number) {
    const dx = x - player.x;
    const dz = z - player.z;
    world.yaw = Math.atan2(dx, dz);
    step(world, { ...idle, moveZ: 1 }, Math.hypot(dx, dz) / 4);
    expect(player.x).toBeCloseTo(x);
    expect(player.z).toBeCloseTo(z);
  }

  function visitTable(label: string) {
    walkTo(door.x, book.z);
    walkTo(book.x - 1.5, book.z);
    expect(currentTarget(world)).toBe(book);
    expect(actionLabel(book, world)).toBe(label);
    step(world, use, 1 / 60);
  }

  walkTo(door.x, player.z);
  walkTo(door.x, door.z - 1.6);
  expect(currentTarget(world)).toBe(door);
  step(world, use, 0.5);
  visitTable('Взять книгу');
  expect(player.held).toBe(book);
  walkTo(door.x, book.z);
  walkTo(door.x, 0.5);
  const [left] = exitPoints(car);
  walkTo(left.x, 0.5);
  walkTo(left.x, left.z);
  expect(currentTarget(world)).toBe(car);
  step(world, { ...use, moveZ: 1 }, 1 / 60);
  expect(world.driving).toBe(car);
  expect(car.speed).toBe(0);
  expect(car).toMatchObject(car.spawn);
  step(world, { ...idle, moveZ: 1 }, 0.6);
  expect(car.x).toBeGreaterThan(car.spawn.x);
  expect(player.held).toBe(book);
  step(world, idle, 1.5);
  const [exit] = exitPoints(car);
  step(world, { ...use, moveZ: 1 }, 1 / 60);
  expect(world.driving).toBeUndefined();
  expect(player.x).toBeCloseTo(exit.x);
  expect(player.z).toBeCloseTo(exit.z);
  expect(player.held).toBe(book);
  walkTo(door.x, exit.z);
  visitTable('Вернуть книгу');
  expect(player.held).toBeUndefined();
  expect(actionLabel(book, world)).toBe('Взять книгу');
});

test('возврат при занятом старте показывает героя рядом с машиной и возвращает книгу на стол', () => {
  const world = createWorld();
  const { player, map: { spawn } } = world;
  const [car] = world.vehicles;
  const [book] = world.tables[0].items;
  const engine = new NullEngine();
  try {
    const { scene, sync } = createView(engine, world);
    const avatar = scene.getTransformNodeByName('player')!;
    const item = scene.getTransformNodeByName(book.id)!;
    player.held = book;
    Object.assign(player, exitPoints(car)[0]);
    world.yaw = Math.PI;
    step(world, use, 1 / 60);
    sync();
    expect(avatar.isEnabled()).toBe(false);
    expect(item.parent?.name).toBe('rightArm');
    expect(recoverCar(world)).toBe(true);
    expect(player).toMatchObject(driverSeat(car));
    expect(player.held).toBe(book);

    Object.assign(car, spawn, { speed: 2, steering: 0.35 });
    syncVehicle(car);
    Object.assign(player, driverSeat(car));
    resetPlayer(world);
    sync();
    expect(world.driving).toBeUndefined();
    expect(car).toMatchObject({ ...spawn, speed: 0, steering: 0 });
    expect(avatar.isEnabled()).toBe(true);
    expect(player.held).toBeUndefined();
    expect(item.parent).toBeNull();
    expect(item.position.asArray()).toEqual([book.x, book.y, book.z]);
    const start = player.z;
    step(world, { ...idle, moveZ: 1 }, 0.25);
    expect(player.z - start).toBeCloseTo(1);
    expect(car).toMatchObject(spawn);
  } finally {
    engine.dispose();
  }
});
