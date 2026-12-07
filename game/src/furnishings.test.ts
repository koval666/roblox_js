import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { toggleCabinet, updateCabinets } from './cabinets';
import { toggleCarry, type CarryItem } from './carry';
import { segmentFraction, walk } from './collision';
import { createDoor, toggleDoor, updateDoor } from './doors';
import { createFurnishings } from './furnishings';
import { buildFurnishings } from './furnishingsView';
import { createHome, garageParts, homePartitions } from './homes';
import { createWorld } from './game';
import { findInteraction, type InteractionTarget } from './interaction';
import { endRest, startRest } from './rest';
import { homeTerrace, houseCeiling, houseFloor, houseLevels, houseWalls, localBox } from './structures';
import { advanceVehicle } from './vehicleMotion';
import { createVehicles, exitPoints, syncVehicle } from './vehicles';

const origin = { x: 0, y: 0, z: 0, yaw: 0 };

test.each([1, 2, 'garage'] as const)('обставленный дом %s: действия, проходы и выход', plan => {
  const house = createHome('furnished', { ...origin, x: 17, z: -36, yaw: 0.74 }, plan);
  const { places: [chair, bed], tables: [{ items }], cabinets, colliders } = createFurnishings(house);
  const door = createDoor(house);
  const { steps, slabs, rails } = houseLevels(house);
  const terrace = homeTerrace(house);
  const box = localBox(house);
  const local = (x: number, z: number, y = 0.01) => box(x, y, z, 0, 0, 0);
  const wallSwitch = { ...local(1.65, -house.depth / 2 + 0.25, 1.15), id: 'switch' };
  const surfaces = [houseFloor(house), ...steps, ...slabs, ...(terrace ? [terrace.floor] : [])];
  const walls = [...houseWalls(house), ...homePartitions(house), ...garageParts(house), houseCeiling(house),
    ...surfaces, ...rails, ...(terrace?.rails ?? []), door.collider, ...colliders];
  const targets = [door, wallSwitch, chair, bed, ...items, ...cabinets.flatMap(cabinet => cabinet.targets)];
  const outside = -house.depth / 2 - 0.9;
  const player = { ...local(0, outside, 0), held: undefined as CarryItem | undefined };

  function checkAction(target: InteractionTarget) {
    player.yaw = Math.atan2(target.x - player.x, target.z - player.z);
    expect(findInteraction(player, targets, walls)?.id).toBe(target.id);
  }

  function go(x: number, z: number, y = 0.01) {
    const to = local(x, z, y);
    const dx = to.x - player.x;
    const dz = to.z - player.z;
    const next = walk(player, dx, dz, walls, surfaces, Math.hypot(dx, dz) / 4);
    expect(next.x, `x для пути к (${x}, ${z}, ${y})`).toBeCloseTo(to.x);
    expect(next.z, `z для пути к (${x}, ${z}, ${y})`).toBeCloseTo(to.z);
    expect(next.y).toBeCloseTo(to.y);
    Object.assign(player, next);
  }

  checkAction(door);
  expect(toggleDoor(door, player)).toBe(true);
  updateDoor(door, player, 1);
  go(0, -house.depth / 2 + 1.4);
  go(0.8, -house.depth / 2 + 1.4);
  checkAction(wallSwitch);
  go(0, 0);
  const double = plan === 2;
  const aisle = double ? -3.32 : 3.07;
  go(aisle, 0);
  const tableZ = double ? -2.35 : 1.5;
  for (const [index, item] of items.entries()) {
    go(aisle, tableZ + (index ? 0.48 : -0.48));
    checkAction(item);
    toggleCarry(player, item);
    expect(player.held).toBe(item);
    checkAction(item);
    toggleCarry(player, item);
    expect(player.held).toBeUndefined();
  }
  go(aisle, 0);

  const [cabinet] = cabinets;
  const cabinetApproachZ = double ? 2.25 : -1.78;
  go(aisle, cabinetApproachZ);
  for (const target of cabinet.targets) {
    const offsetX = (target.x - house.x) * Math.cos(house.yaw) - (target.z - house.z) * Math.sin(house.yaw);
    go(offsetX, cabinetApproachZ);
    checkAction(target);
    toggleCabinet(target);
    updateCabinets(cabinets, 1);
    expect(target).toMatchObject({ isOpen: true, progress: 1 });
  }
  go(aisle, cabinetApproachZ);
  go(aisle, 0);
  go(0, 0);

  const upper = double ? house.height / 2 : 0.01;
  if (double) {
    go(0, -3.5);
    go(4.7, -3.5);
    go(4.7, 3.5, upper);
    go(0, 3.5, upper);
  }
  const chairApproach = double ? { x: -4.04, z: -1.63 } : { x: -3.34, z: -1.58 };
  go(0, double ? chairApproach.z : 0, upper);
  go(chairApproach.x, double ? chairApproach.z : 0, upper);
  go(chairApproach.x, chairApproach.z, upper);
  checkAction(chair);
  startRest(player, chair);
  expect(endRest(player, chair, walls)).toBe(true);
  if (double) {
    go(chairApproach.x, chairApproach.z, upper);
    const { x, z } = terrace!.opening;
    const deckX = x - 1.35;
    const cameraHeight = upper + 1.45;
    expect(segmentFraction(local(x + 1, z, cameraHeight), local(deckX, z, cameraHeight), walls, 0.2)).toBe(1);
    expect(segmentFraction(local(x + 1, z, 1.45), local(deckX, z, 1.45), walls, 0.2)).toBeLessThan(1);
    go(deckX, z, upper);
    for (const [outsideX, outsideZ] of [[deckX - 3, z], [deckX, z + 4], [deckX, z - 4]]) {
      const outside = local(outsideX, outsideZ, upper);
      const dx = outside.x - player.x;
      const dz = outside.z - player.z;
      const blocked = walk(player, dx, dz, walls, surfaces, 1);
      expect(blocked.y).toBeCloseTo(upper);
      expect(blocked.grounded).toBe(true);
      expect(Math.hypot(blocked.x - outside.x, blocked.z - outside.z)).toBeGreaterThan(1);
    }
    go(deckX, z - 1.25, upper);
    go(deckX, z, upper);
    go(chairApproach.x, chairApproach.z, upper);
    go(0, chairApproach.z, upper);
    go(0, 2.7, upper);
    go(-3.38, 2.7, upper);
  } else {
    go(-2.61, 0);
    go(-2.61, 2.24);
  }
  checkAction(bed);
  startRest(player, bed);
  expect(endRest(player, bed, walls)).toBe(true);
  if (double) {
    go(0, 2.7, upper);
    go(0, 3.5, upper);
    go(4.7, 3.5, upper);
    go(4.7, -3.5);
    go(0, -3.5);
  } else {
    go(-2.58, 0);
    go(0, 0);
  }
  go(0, outside, 0);
  expect(toggleDoor(door, player)).toBe(true);
  updateDoor(door, player, 1);
  expect(door.progress).toBe(0);
});

test('каждый жилой участок получает свои предметы и коллайдеры', () => {
  const world = createWorld('island');
  const homes = world.furnished;
  const targets = homes.flatMap(home => [...home.places, ...home.tables.flatMap(set => set.items),
    ...home.cabinets.flatMap(cabinet => cabinet.targets)]);
  expect(homes).toHaveLength(23);
  expect(targets).toHaveLength(homes.length * 6);
  expect(new Set(targets.map(target => target.id)).size).toBe(targets.length);
  expect(targets.every(target => world.targets.includes(target))).toBe(true);
  for (const home of homes) {
    expect(home.colliders.every(wall => world.walls.includes(wall))).toBe(true);
    expect(home.props.some(prop => prop.kind === 'sink')).toBe(true);
    expect(home.places.every(place => home.colliders.includes(place.collider))).toBe(true);
  }
  const [first, second] = homes;
  const [control] = first.cabinets[0].targets;
  toggleCabinet(control);
  updateCabinets(first.cabinets, 1);
  expect(second.cabinets[0].targets[0]).toMatchObject({ isOpen: false, progress: 0 });
});

test('обставленный гараж сохраняет место для фургона и проход к фасаду', () => {
  const house = createHome('garage', { ...origin, yaw: 0.66 }, 'garage');
  const furniture = createFurnishings(house);
  const walls = [...houseWalls(house), ...garageParts(house), ...furniture.colliders];
  const surfaces = walls.filter(wall => wall.surface);
  const car = createVehicles()[2];
  const box = localBox(house);
  const start = box(7.8, 0, -9, 0, 0, 0);
  Object.assign(car, { x: start.x, z: start.z, yaw: start.yaw });
  syncVehicle(car);
  advanceVehicle(car, 0, 1, 2, walls, surfaces, 120);
  const centre = box(7.8, 0, 0, 0, 0, 0);
  expect(Math.hypot(car.x - centre.x, car.z - centre.z)).toBeLessThan(4 - car.model.depth / 2);
  const toolboard = furniture.props.find(prop => prop.kind === 'toolboard')!;
  expect(toolboard.bounds.y).toBeGreaterThan(car.y + car.model.height);
  const exit = exitPoints(car)[0];
  const path = walk(exit, -Math.sin(car.yaw) * 7, -Math.cos(car.yaw) * 7, walls, surfaces, 2);
  expect(Math.hypot(path.x - exit.x, path.z - exit.z)).toBeCloseTo(7);
});

test('дальние интерьеры отключаются, а книга остаётся видимой на руке', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const arm = new TransformNode('rightArm', scene);
    const first = createFurnishings(createHome('first', { ...origin, x: -25, yaw: -0.7 }, 1));
    const second = createFurnishings(createHome('second', { ...origin, x: 20, yaw: 1.2 }, 2));
    const [book, mug] = first.tables[0].items;
    const sync = buildFurnishings(scene, [first, second]);
    const firstRoom = scene.getTransformNodeByName('first-interior')!;
    const secondRoom = scene.getTransformNodeByName('second-interior')!;
    const bookModel = scene.getTransformNodeByName(book.id)!;
    const mugModel = scene.getTransformNodeByName(mug.id)!;
    sync(first.house, book);
    expect(firstRoom.isEnabled()).toBe(true);
    expect(secondRoom.isEnabled()).toBe(false);
    expect(firstRoom.getChildMeshes(true).length).toBeLessThan(20);
    expect(firstRoom.getChildMeshes(true).every(mesh => mesh.getBoundingInfo().boundingBox.centerWorld.x < 0)).toBe(true);
    expect(mugModel.parent).toBe(firstRoom);

    sync(second.house, book);
    expect(firstRoom.isEnabled()).toBe(false);
    expect(secondRoom.isEnabled()).toBe(true);
    expect(bookModel.parent).toBe(arm);
    expect(bookModel.isEnabled()).toBe(true);
    expect(mugModel.isEnabled()).toBe(false);

    sync(first.house, undefined);
    expect(bookModel.parent).toBe(firstRoom);
    expect(bookModel.position.x).toBeCloseTo(book.x);
    expect(bookModel.position.z).toBeCloseTo(book.z);
  } finally {
    engine.dispose();
  }
});
