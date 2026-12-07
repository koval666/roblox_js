import { expect, test } from 'vitest';
import { movePlayer, playerHeight, playerRadius, segmentFraction } from './collision';
import { createWorld, resetPlayer, step, type World } from './game';
import type { House } from './map';
import { houseWalls, type WallBox } from './structures';

const houses = createWorld().map.objects.filter(object => object.type === 'house');

function openDoor(world: World, house: House) {
  step(world, { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 }, 0.5);
  expect(world.doors.find(door => door.id === house.id)?.progress).toBe(1);
}

function local(house: House, x: number, z: number) {
  const cos = Math.cos(house.yaw);
  const sin = Math.sin(house.yaw);
  return { x: house.x + x * cos + z * sin, y: house.y, z: house.z - x * sin + z * cos };
}

test.each(houses)('$id — проход через дверь в обе стороны, у косяка учитывается ширина героя', house => {
  const world = createWorld();
  const outside = local(house, 0, -house.depth / 2 - 1);
  const inside = local(house, 0, -house.depth / 2 + 1);
  Object.assign(world.player, outside);
  world.yaw = house.yaw;
  openDoor(world, house);
  const actions = { moveX: 0, moveZ: 1, look: 0, tilt: 0, interactions: 0 };
  step(world, actions, 0.5);
  expect(world.player.x).toBeCloseTo(inside.x);
  expect(world.player.z).toBeCloseTo(inside.z);
  step(world, { ...actions, moveZ: -1 }, 0.5);
  expect(world.player.x).toBeCloseTo(outside.x);
  expect(world.player.z).toBeCloseTo(outside.z);

  const offset = house.doorWidth / 2 - playerRadius / 2;
  Object.assign(world.player, local(house, offset, -house.depth / 2 - 1));
  const stop = local(house, offset, -house.depth / 2 - playerRadius);
  step(world, actions, 0.5);
  expect(world.player.x).toBeCloseTo(stop.x);
  expect(world.player.z).toBeCloseTo(stop.z);
  step(world, actions, 1 / 60);
  expect(world.player.walkDistance).toBe(0);
});

test.each(houses)('$id — длинный шаг скользит вдоль стены и останавливается в углу', house => {
  const walls = houseWalls(house);
  const right = house.width / 2 - house.wallThickness - playerRadius;
  const back = house.depth / 2 - house.wallThickness - playerRadius;
  for (const z of [1, 12]) {
    const goal = local(house, 20, z);
    const end = movePlayer(house, goal.x - house.x, goal.z - house.z, walls);
    const expected = local(house, right, Math.min(z, back));
    expect(end.x).toBeCloseTo(expected.x);
    expect(end.z).toBeCloseTo(expected.z);
  }
});

test('точное касание позволяет отойти и двигаться параллельно тонкой стене', () => {
  const wall: WallBox = { x: 0, y: 0, z: 0, yaw: 0, width: 12, depth: 0.02, height: 3 };
  const start = { x: 0, y: 0, z: -playerRadius - wall.depth / 2 };
  expect(movePlayer(start, 1, 0, [wall])).toEqual({ x: 1, z: start.z });
  expect(movePlayer(start, 0, -1, [wall])).toEqual({ x: 0, z: start.z - 1 });
  expect(movePlayer(start, 0, 20, [wall]).z).toBeCloseTo(start.z);
  expect(movePlayer(start, 0, 20, [{ ...wall, y: playerHeight + 0.1 }]).z).toBeCloseTo(start.z + 20);
});

test.each(houses)('$id — луч видит через проём и упирается в перемычку над ним', house => {
  const walls = houseWalls(house);
  const from = local(house, 0, -house.depth / 2 - 1);
  const to = local(house, 0, -house.depth / 2 + 1);
  from.y = to.y = house.y + 1;
  expect(segmentFraction(from, to, walls)).toBe(1);
  from.y = to.y = house.y + house.doorHeight + 0.1;
  expect(segmentFraction(from, to, walls)).toBeCloseTo(0.5);
  expect(segmentFraction(from, to, walls, 0.2)).toBeCloseTo(0.4);
});

function go(world: World, dx: number, dz: number) {
  const length = Math.hypot(dx, dz);
  step(world, { moveX: dx / length, moveZ: dz / length, look: 0, tilt: 0, interactions: 0 }, length / 4);
}

const mint = houses.find(house => house.floors === 2)!;

test('маршрут от двери по лестнице на второй этаж, обратно и под перекрытием', () => {
  const world = createWorld();
  const { player } = world;
  world.yaw = mint.yaw;
  Object.assign(player, local(mint, 0, -4.5));
  openDoor(world, mint);
  function at(x: number, z: number, y: number) {
    const expected = local(mint, x, z);
    expect(player.x).toBeCloseTo(expected.x);
    expect(player.z).toBeCloseTo(expected.z);
    expect(player.y).toBeCloseTo(y);
  }
  go(world, 0, 2);
  go(world, 3.2, 0);
  at(3.2, -2.5, 0.01);
  const heights = new Set<number>();
  for (let i = 0; i < 75; i++) {
    const before = player.y;
    go(world, 0, 4 / 60);
    expect(player.y - before).toBeGreaterThanOrEqual(-1e-6);
    expect(player.y - before).toBeLessThanOrEqual(0.201);
    heights.add(player.y);
  }
  expect(heights.size).toBeGreaterThan(10);
  at(3.2, 2.5, mint.height / 2);
  go(world, -3.2, 0);
  go(world, 0, -2.5);
  at(0, 0, mint.height / 2);
  go(world, 0, 2.5);
  go(world, 3.2, 0);
  go(world, 0, -5);
  at(3.2, -2.5, 0.01);
  go(world, -3.2, 0);
  go(world, 0, 2.5);
  at(0, 0, 0.01);
  go(world, 0, -4.5);
  at(0, -4.5, 0);
});

test('сбоку нельзя войти в ступени снизу или упасть в проём сверху', () => {
  const world = createWorld();
  world.yaw = mint.yaw;
  for (const y of [0.01, mint.height / 2]) {
    Object.assign(world.player, local(mint, 0, 0), { y });
    go(world, 4, 0);
    expect(Math.hypot(world.player.x - mint.x, world.player.z - mint.z)).toBeCloseTo(1.45);
    expect(world.player.y).toBeCloseTo(y);
  }
});

test('по склону можно пройти в обе стороны, луч касается его у поверхности', () => {
  const world = createWorld();
  const slope = world.map.objects.find(object => object.type === 'slope')!;
  Object.assign(world.player, { x: slope.x, z: slope.z - slope.depth / 2, y: 0 });
  for (const direction of [1, -1]) {
    go(world, 0, direction * slope.depth / 6);
    expect(world.player.y).toBeCloseTo(slope.height / 2);
    const from = { ...world.player, y: slope.height };
    expect(segmentFraction(from, { ...from, y: 0 }, world.walls)).toBeCloseTo(0.5);
    go(world, 0, direction * slope.depth / 3);
    expect(world.player.y).toBeCloseTo(slope.height);
    go(world, 0, direction * slope.depth / 2);
    expect(world.player.y).toBeCloseTo(0);
  }
});

test('ручной и автоматический возврат сохраняют объект героя и восстанавливают обзор', () => {
  const world = createWorld();
  const { player } = world;
  const initial = createWorld();
  world.pitch = 0.9;
  world.yaw = 1;
  go(world, 1, 2);
  resetPlayer(world);
  expect(world.player).toBe(player);
  expect(world).toEqual({ ...initial, resets: 1 });
  player.x = world.groundSize / 2 - 0.01;
  go(world, 1, 0);
  expect(world).toEqual({ ...initial, resets: 2 });
  const invalidPositions = [{ y: -1 }, { x: Infinity }, { z: -world.groundSize }];
  for (const [index, invalid] of invalidPositions.entries()) {
    Object.assign(player, invalid);
    go(world, 1, 0);
    expect(world).toEqual({ ...initial, resets: 3 + index });
  }
});
