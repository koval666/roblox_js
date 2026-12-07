import { expect, test } from 'vitest';
import { playerHeight, playerRadius, supportHeight } from './collision';
import { createWorld, currentTarget, resetPlayer, step, type World } from './game';
import { houseLevels, localBox } from './structures';
import { exitPoints } from './vehicles';

const dt = 1 / 60;
const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const jump = { ...idle, jump: true };
const use = { ...idle, interactions: 1 };

function land(world: World, actions = idle) {
  for (let i = 0; i < 90 && !world.player.grounded; i++) step(world, actions, dt);
  expect(world.player).toMatchObject({ grounded: true, verticalSpeed: 0 });
}

test('прыжок с места, повтор в воздухе, новое нажатие с земли и возврат', () => {
  const world = createWorld();
  const { player, map: { spawn } } = world;
  step(world, jump, 0.2);
  expect(player.y).toBeGreaterThan(spawn.y);
  expect(player.verticalSpeed).toBeGreaterThan(0);
  expect(player.grounded).toBe(false);
  step(world, idle, 0.3);
  const falling = player.verticalSpeed;
  expect(falling).toBeLessThan(0);
  step(world, jump, dt);
  expect(player.verticalSpeed).toBeLessThan(falling);
  land(world);
  expect(player.y).toBeCloseTo(spawn.y);
  step(world, jump, dt);
  expect(player.verticalSpeed).toBeGreaterThan(0);
  resetPlayer(world);
  expect(player).toMatchObject({ ...spawn, grounded: true, verticalSpeed: 0 });
});

test('на ходу можно одновременно прыгнуть и повернуть камеру, тонкая стена останавливает в воздухе', () => {
  const world = createWorld();
  const { player, map: { spawn } } = world;
  world.walls.push({ ...spawn, x: spawn.x + 2, width: 0.02, height: 5, depth: 4 });
  step(world, { ...jump, moveZ: 1, look: Math.PI / 2, tilt: 0.1 }, 0.4);
  expect(player.y).toBeGreaterThan(spawn.y + 1);
  expect(player.x).toBeCloseTo(spawn.x + 2 - playerRadius - 0.01);
  expect(player.z).toBeCloseTo(spawn.z);
  expect(world.yaw).toBeCloseTo(Math.PI / 2);
  expect(world.pitch).toBeCloseTo(0.32);
  land(world, { ...idle, moveZ: 1 });
  expect(player.x).toBeCloseTo(spawn.x + 2 - playerRadius - 0.01);
});

const mint = createWorld().map.objects.filter(object => object.type === 'house').find(house => house.floors === 2)!;
const { slabs, steps } = houseLevels(mint);

test('нижняя грань перекрытия гасит скорость, на втором этаже оно служит полом', () => {
  const world = createWorld();
  const { player } = world;
  Object.assign(player, { x: mint.x, z: mint.z, y: 0.01 });
  step(world, jump, dt);
  for (let i = 0; i < 30 && player.verticalSpeed > 0; i++) {
    step(world, idle, dt);
    expect(player.y + playerHeight).toBeLessThanOrEqual(slabs[0].y);
  }
  expect(player.y + playerHeight).toBeCloseTo(slabs[0].y);
  expect(player.verticalSpeed).toBe(0);
  land(world);
  expect(player.y).toBeCloseTo(0.01);
  player.y = mint.height / 2;
  step(world, jump, 0.2);
  expect(player.y).toBeGreaterThan(mint.height / 2);
  land(world);
  expect(player.y).toBeCloseTo(mint.height / 2);
});

test.each([2.2, 2.5])('в прыжке перекрытие на высоте %s м блокирует вход сбоку до снижения', y => {
  const world = createWorld();
  const { player } = world;
  const slab = { ...player, y, z: player.z + 2.5, width: 4, depth: 1, height: 0.1, surface: 'flat' as const };
  world.walls.push(slab);
  world.surfaces.push(slab);
  const stop = slab.z - slab.depth / 2 - playerRadius;
  step(world, { ...jump, moveZ: 1 }, 0.4);
  expect(player.y + playerHeight).toBeGreaterThan(slab.y);
  expect(player.z).toBeCloseTo(stop);
  land(world, { ...idle, moveZ: 1 });
  expect(player.z).toBeGreaterThan(stop);
});

test('после запрыгивания на низкий предмет герой стоит на нём, с края падает под действием тяжести', () => {
  const world = createWorld();
  const { player } = world;
  const low = { ...player, z: player.z + 2.8, width: 2, depth: 1, height: 0.8 };
  world.walls.push(low);
  step(world, { ...jump, moveZ: 1 }, 0.5);
  land(world);
  expect(player.y).toBeCloseTo(low.y + low.height);
  step(world, { ...idle, moveZ: -1 }, 0.1);
  expect(player.grounded).toBe(false);
  expect(player.verticalSpeed).toBeLessThan(0);
  expect(player.y).toBeGreaterThan(world.map.spawn.y);
  land(world);
  expect(player.y).toBeCloseTo(supportHeight(player, world.surfaces));
});

test('прыжок на лестницу заканчивается на ступени', () => {
  const world = createWorld();
  const { player } = world;
  const { x, z } = localBox(mint)(3.2, 0, -2.1, 0, 0, 0);
  Object.assign(player, { x, z, y: 0.01 });
  world.yaw = mint.yaw;
  step(world, { ...jump, moveZ: 1 }, 0.2);
  expect(player.grounded).toBe(false);
  land(world, { ...idle, moveZ: 1 });
  expect(player.y).toBeGreaterThan(0.2);
  expect(player.y).toBeCloseTo(supportHeight(player, steps));
});

test('на склоне высоту приземления определяет точка под ногами', () => {
  const world = createWorld();
  const { player } = world;
  const hill = world.map.objects.find(object => object.type === 'slope')!;
  Object.assign(player, { x: hill.x, y: 0, z: hill.z - hill.depth / 2 });
  step(world, { ...jump, moveZ: 1 }, 0.2);
  expect(player.grounded).toBe(false);
  land(world, { ...idle, moveZ: 1 });
  expect(player.y).toBeGreaterThan(0);
  expect(player.y).toBeLessThan(hill.height);
  expect(player.y).toBeCloseTo(supportHeight(player, world.surfaces));
});

test.each(['chair', 'bed', 'vehicle'] as const)('%s — в воздухе нельзя сесть или лечь, в позе нельзя прыгнуть', kind => {
  const world = createWorld();
  const { player } = world;
  const target = kind === 'vehicle' ? world.vehicles[0] : world.places.find(place => place.kind === kind)!;
  if (target.kind === 'vehicle') Object.assign(player, exitPoints(target)[0]);
  else Object.assign(player, { x: target.x, z: target.z, y: target.collider.y },
    kind === 'chair' ? { z: target.z - 1.3 } : { x: target.x + 1.5 });
  world.yaw = Math.atan2(target.x - player.x, target.z - player.z);
  expect(currentTarget(world)).toBe(target);
  step(world, jump, dt);
  expect(currentTarget(world)).toBeUndefined();
  step(world, use, dt);
  expect(player.rest).toBeUndefined();
  expect(world.driving).toBeUndefined();
  land(world);
  step(world, use, dt);
  expect(player.rest ?? world.driving).toBe(target);
  const y = player.y;
  step(world, jump, 0.2);
  expect(player).toMatchObject({ y, grounded: true, verticalSpeed: 0 });
  step(world, { ...use, jump: true }, dt);
  expect(player).toMatchObject({ grounded: true, verticalSpeed: 0, rest: undefined });
  expect(world.driving).toBeUndefined();
});
