import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { blockBuildings, blockWalls } from './blocks';
import { movePlayer, segmentFraction } from './collision';
import { buildDoors } from './doorView';
import { toggleDoor, updateDoor } from './doors';
import { createWorld, currentTarget, step } from './game';
import { findInteraction } from './interaction';
import { createPublicDoors, isVehicleEntrance } from './publicDoors';
import { localBox } from './structures';

const entrances = blockBuildings.flatMap(building => building.entrances);
const pedestrianEntrances = entrances.filter(entry => !isVehicleEntrance(entry.id));

test.each(pedestrianEntrances)('$id открывается с улицы и пропускает игрока в обе стороны', entry => {
  const world = createWorld('island');
  const { doors, walls } = world;
  const door = doors.find(candidate => candidate.id === entry.id)!;
  const outside = entry.approach;
  const inside = { ...localBox(entry.at)(0, 0, 1.1, 0, 0, 0), yaw: entry.at.yaw + Math.PI };
  const dx = inside.x - outside.x;
  const dz = inside.z - outside.z;

  Object.assign(world.player, outside);
  world.yaw = outside.yaw;
  expect(currentTarget(world)).toBe(door);
  const stopped = movePlayer(outside, dx, dz, walls);
  expect(Math.hypot(stopped.x - outside.x, stopped.z - outside.z)).toBeLessThan(1);

  const atLeaf = { ...outside, ...stopped };
  Object.assign(world.player, atLeaf);
  step(world, { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 }, 0.5);
  expect(door.isOpen).toBe(true);
  expect(door.progress).toBe(1);
  expect(findInteraction(inside, doors, walls)).toBe(door);
  const entered = movePlayer(outside, dx, dz, walls);
  expect(entered.x).toBeCloseTo(inside.x);
  expect(entered.z).toBeCloseTo(inside.z);
  const exited = movePlayer(inside, -dx, -dz, walls);
  expect(exited.x).toBeCloseTo(outside.x);
  expect(exited.z).toBeCloseTo(outside.z);

  expect(toggleDoor(door, outside)).toBe(true);
  updateDoor(door, outside, 1);
  expect(door.progress).toBe(0);
  expect(movePlayer(outside, dx, dz, walls)).toEqual(stopped);
});

test('пять въездов остаются открытыми независимо от пешеходных дверей', () => {
  const doors = createPublicDoors();
  const walls = [...blockWalls, ...doors.map(door => door.collider)];
  const bays = entrances.filter(entry => !doors.some(door => door.id === entry.id));
  expect(bays.map(entry => entry.id)).toEqual([
    'town-hospital-ambulance', 'town-fire-engine', 'town-greasy-gary-garage',
    'town-frank-showroom', 'airport-hangar-apron',
  ]);
  for (const { id, at, approach } of bays) {
    const inside = localBox(at)(0, 1.2, 1.4, 0, 0, 0);
    expect(segmentFraction({ ...approach, y: 1.2 }, inside, walls, 1.05), id).toBe(1);
  }
});

test('правая створка вышки ждёт освобождения сектора и поворачивает видимую модель', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const doors = createPublicDoors();
    const door = doors.find(candidate => candidate.id === 'airport-tower-main')!;
    const sync = buildDoors(scene, doors);
    const entry = entrances.find(candidate => candidate.id === door.id)!;
    const leaf = scene.getTransformNodeByName(`${door.id}-door`)!;
    const outside = entry.approach;
    const hingeFrame = localBox(door.hinge);
    const inSweep = hingeFrame(-1, 0, 1, 0, 0, 0);

    expect(door.hingeSide).toBe('right');
    expect(toggleDoor(door, outside)).toBe(true);
    updateDoor(door, inSweep, 1);
    expect(door.progress).toBe(0);
    updateDoor(door, outside, 1);
    sync();
    expect(toggleDoor(door, inSweep)).toBe(false);
    expect(leaf.position.asArray()).toEqual([door.collider.x, door.collider.y, door.collider.z]);
    expect(leaf.rotation.y).toBeCloseTo(door.hinge.yaw + Math.PI / 2);
    expect(leaf.getChildMeshes()).toHaveLength(1);
    expect(doors.filter(candidate => candidate.isOpen)).toEqual([door]);
    expect(createPublicDoors().some(candidate => candidate.isOpen)).toBe(false);
  } finally {
    engine.dispose();
  }
});
