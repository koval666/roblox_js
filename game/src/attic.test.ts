import { expect, test } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { attic, atticDresser, atticEntry, atticExit, bunkClimb, onUpperBunk } from './attic';
import { actionLabel, createWorld, currentTarget, resetPlayer, step, type World } from './game';
import type { Pose } from './map';
import { publicInteriors } from './publicRooms';
import { localBox } from './structures';
import { createView } from './view';

const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const use = { ...idle, interactions: 1 };
const tick = 1 / 60;
const police = publicInteriors.find(({ building }) => building.id === 'town-police')!;
const cell = police.rooms.find(({ id }) => id === 'town-police-cell-2')!;
const entrance = police.building.entrances[0];
const at = localBox(police.building);

function aimAt(world: World, point: Pick<Pose, 'x' | 'z'>) {
  world.yaw = Math.atan2(point.x - world.player.x, point.z - world.player.z);
}

function walkTo(world: World, point: Pick<Pose, 'x' | 'z'>) {
  aimAt(world, point);
  const duration = Math.hypot(point.x - world.player.x, point.z - world.player.z) / 4;
  const count = Math.ceil(duration / tick);
  for (let frame = 0; frame < count; frame++) step(world, { ...idle, moveZ: 1 }, duration / count);
  expect(world.player.x).toBeCloseTo(point.x);
  expect(world.player.z).toBeCloseTo(point.z);
}

test('B06 — с улицы на чердак через койку и обратно на улицу', () => {
  const world = createWorld('island');
  Object.assign(world.player, entrance.approach);
  world.yaw = entrance.approach.yaw;
  expect(currentTarget(world)?.id).toBe(entrance.id);
  step(world, use, tick);
  step(world, idle, 0.5);
  expect(world.doors.find(door => door.id === entrance.id)?.progress).toBe(1);

  const interior = at(0, 0, -5.1, 0, 0, 0);
  const hall = at(-1.02, 0, -5.1, 0, 0, 0);
  const passage = { x: cell.doorway!.x, z: hall.z };
  const room = { x: cell.doorway!.x, z: cell.bounds.z - 1.41 };
  const climb = localBox(bunkClimb)(-0.78, 0, 0, 0, 0, 0);
  for (const waypoint of [interior, hall, passage, room, climb]) walkTo(world, waypoint);
  aimAt(world, atticEntry);
  expect(currentTarget(world)).not.toBe(atticEntry);
  aimAt(world, bunkClimb);
  expect(currentTarget(world)).toBe(bunkClimb);
  expect(actionLabel(bunkClimb, world)).toBe('Забраться на верхнюю койку');
  step(world, use, tick);
  expect(onUpperBunk(world.player)).toBe(true);
  expect(currentTarget(world)).toBe(atticEntry);
  step(world, use, tick);
  expect(world.attic).toBe(true);
  expect(world.player.y).toBe(attic.y);

  const route = localBox(atticEntry.destination);
  const center = route(0, 0, 4.6, 0, 0, 0);
  const dresser = localBox(atticDresser)(0, 0, -1.7, 0, 0, 0);
  walkTo(world, center);
  walkTo(world, dresser);
  expect(currentTarget(world)).toBeUndefined();
  walkTo(world, center);
  walkTo(world, atticEntry.destination);
  aimAt(world, atticExit);
  expect(currentTarget(world)).toBe(atticExit);
  step(world, use, tick);
  expect(world.attic).toBe(false);
  expect(onUpperBunk(world.player)).toBe(true);
  const frontOfBunk = localBox(bunkClimb)(0.81, 0, -2.4, 0, 0, 0);
  walkTo(world, frontOfBunk);
  step(world, idle, 0.45);
  expect(world.player.grounded).toBe(true);
  expect(world.player.y).toBeCloseTo(cell.bounds.y);
  const besideBunk = { x: frontOfBunk.x, z: climb.z };
  for (const waypoint of [besideBunk, climb, room, passage, hall, interior, entrance.approach]) walkTo(world, waypoint);
  expect(world.resets).toBe(0);
});

test('чердак рисуется после входа, а сброс возвращает игрока на остров', () => {
  const world = createWorld('island');
  const engine = new NullEngine();
  try {
    const { scene, sync } = createView(engine, world);
    expect(scene.getMeshByName('town-police-cell-2-bunks')).toBeTruthy();
    expect(scene.getMeshByName(attic.id)).toBeNull();
    Object.assign(world.player, bunkClimb.destination);
    aimAt(world, atticEntry);
    sync();
    expect(scene.getTransformNodeByName('player')!.isEnabled()).toBe(false);
    step(world, use, tick);
    sync();
    expect(world.attic).toBe(true);
    expect(scene.getMeshByName(attic.id)).toBeTruthy();
    expect(scene.activeCamera!.position.y).toBeLessThan(0);
    resetPlayer(world);
    sync();
    expect(world.attic).toBe(false);
    expect(world.player).toMatchObject(world.map.spawn);
    expect(scene.activeCamera!.position.y).toBeGreaterThan(0);
  } finally {
    engine.dispose();
  }
});
