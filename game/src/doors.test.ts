import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { movePlayer } from './collision';
import { buildDoors } from './doorView';
import { createDoor, toggleDoor, updateDoor } from './doors';
import { findInteraction } from './interaction';
import { loadMap, type House } from './map';
import { houseWalls } from './structures';

const houses = loadMap().objects.filter(object => object.type === 'house');

function atDoor(house: House, side: number, lateral = 0) {
  const z = -(house.depth - house.wallThickness) / 2 + side;
  return {
    x: house.x + z * Math.sin(house.yaw) + lateral * Math.cos(house.yaw),
    y: house.y + 0.02,
    z: house.z + z * Math.cos(house.yaw) - lateral * Math.sin(house.yaw),
    yaw: house.yaw + (side > 0 ? Math.PI : 0),
  };
}

test.each(houses)('$id — открытая дверь пропускает в обе стороны, закрытая останавливает игрока', house => {
  const door = createDoor(house);
  const walls = [...houseWalls(house), door.collider];
  const outside = atDoor(house, -1.25);
  const inside = atDoor(house, 1.25);
  const dx = inside.x - outside.x;
  const dz = inside.z - outside.z;

  expect(findInteraction(outside, [door], walls)).toBe(door);
  const stopped = movePlayer(outside, dx, dz, walls);
  expect(Math.hypot(stopped.x - outside.x, stopped.z - outside.z)).toBeLessThan(1);
  // При нажатии E вплотную к створке она поворачивается от игрока.
  const atSlab = { ...outside, ...stopped };
  expect(toggleDoor(door, atSlab)).toBe(true);
  updateDoor(door, atSlab, 0.2);
  expect(door.progress).toBeGreaterThan(0);
  expect(door.progress).toBeLessThan(1);
  updateDoor(door, outside, 1);

  expect(door.progress).toBe(1);
  expect(walls.at(-1)).toBe(door.collider);
  const entry = movePlayer(outside, dx, dz, walls);
  expect(entry.x).toBeCloseTo(inside.x);
  expect(entry.z).toBeCloseTo(inside.z);
  expect(findInteraction(inside, [door], walls)).toBe(door);
  const exit = movePlayer(inside, -dx, -dz, walls);
  expect(exit.x).toBeCloseTo(outside.x);
  expect(exit.z).toBeCloseTo(outside.z);

  expect(toggleDoor(door, outside)).toBe(true);
  updateDoor(door, outside, 1);
  expect(door.progress).toBe(0);
  const blockedAgain = movePlayer(outside, dx, dz, walls);
  expect(blockedAgain.x).toBeCloseTo(stopped.x);
  expect(blockedAgain.z).toBeCloseTo(stopped.z);
});

test.each(houses)('$id — проверяется вся дуга поворота и высота игрока', house => {
  const door = createDoor(house);
  const outside = atDoor(house, -1.25);
  // За пределами обоих конечных положений створки, в середине траектории.
  const inSweep = atDoor(house, 1.15, 1.15 - door.collider.width / 2);

  expect(toggleDoor(door, outside)).toBe(true);
  updateDoor(door, inSweep, 1);
  expect(door.progress).toBe(0);
  updateDoor(door, outside, 1);
  expect(door.progress).toBe(1);
  expect(toggleDoor(door, inSweep)).toBe(false);
  expect(door.isOpen).toBe(true);

  expect(toggleDoor(door, { ...inSweep, y: house.y + house.doorHeight })).toBe(true);
  updateDoor(door, outside, 0.06);
  const progress = door.progress;
  expect(progress).toBeLessThan(1);
  updateDoor(door, inSweep, 1);
  expect(door.progress).toBe(progress);
  expect(door.isOpen).toBe(true);
  updateDoor(door, outside, 1);
  expect(door.progress).toBe(1);
});

test('состояние домов независимое, модель и коллайдер используют одну позицию створки', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const [first, second] = houses.map(createDoor);
    const sync = buildDoors(scene, [first, second]);
    const firstLeaf = scene.getTransformNodeByName(`${first.id}-door`)!;
    const secondLeaf = scene.getTransformNodeByName(`${second.id}-door`)!;
    const secondPosition = secondLeaf.position.clone();
    const outside = atDoor(houses[0], -1.25);
    toggleDoor(first, outside);
    updateDoor(first, outside, 0.3);
    sync();

    expect(firstLeaf.rotation.y).toBe(first.collider.yaw);
    expect(firstLeaf.position.asArray()).toEqual([first.collider.x, first.collider.y, first.collider.z]);
    expect(first.collider.x - first.collider.width / 2 * Math.cos(first.collider.yaw)).toBeCloseTo(first.hinge.x);
    expect(first.collider.z + first.collider.width / 2 * Math.sin(first.collider.yaw)).toBeCloseTo(first.hinge.z);
    expect(secondLeaf.position.equals(secondPosition)).toBe(true);
    expect(second.isOpen).toBe(false);
    expect(second.progress).toBe(0);

    const away = atDoor(houses[1], -1.25);
    updateDoor(first, away, 1);
    updateDoor(first, outside, 1);
    expect(first.progress).toBe(1);
    expect(first.isOpen).toBe(true);
  } finally {
    engine.dispose();
  }
});
