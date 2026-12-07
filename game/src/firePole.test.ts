import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { segmentFraction, supportHeight } from './collision';
import { firePole, firePoleOpening } from './firePole';
import { actionLabel, createWorld, currentTarget, resetPlayer, step, type World } from './game';
import type { Pose } from './map';
import { isVehicleEntrance } from './publicDoors';
import { publicInteriors } from './publicRooms';
import { buildPublicRooms } from './publicRoomsView';
import { localBox } from './structures';
import { walkSpeed } from './swim';

const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const use = { ...idle, interactions: 1 };
const tick = 1 / 60;
const { building } = publicInteriors.find(({ building }) => building.id === firePole.buildingId)!;
const { x, z, elevation } = firePoleOpening;
const { shaft, exit, target } = firePole;
const local = localBox(building);
const at = (x: number, y: number, z: number) => local(x, y, z, 0, 0, 0);
const upper = at(x + 2.38, elevation, z);

function aim(world: World, point: Pick<Pose, 'x' | 'z'>) {
  world.yaw = Math.atan2(point.x - world.player.x, point.z - world.player.z);
}

function walkTo(world: World, point: Pick<Pose, 'x' | 'z'>) {
  aim(world, point);
  const duration = Math.hypot(point.x - world.player.x, point.z - world.player.z) / walkSpeed;
  const count = Math.ceil(duration / tick);
  for (let frame = 0; frame < count; frame++) step(world, { ...idle, moveZ: 1 }, duration / count);
  expect(world.player.x).toBeCloseTo(point.x);
  expect(world.player.z).toBeCloseTo(point.z);
}

test('между двумя гаражными въездами есть сплошной простенок', () => {
  const bays = building.entrances.filter(({ id }) => isVehicleEntrance(id));
  expect(bays.map(({ id }) => id)).toEqual(['town-fire-engine', 'town-fire-engine-2']);
  const [left, right] = bays;
  const pier = (left.offset + left.width / 2 + right.offset - right.width / 2) / 2;
  const front = -building.depth / 2;
  expect(segmentFraction(at(pier, 1.2, front - 1), at(pier, 1.2, front + 1), building.walls)).toBeLessThan(1);
});

test('от тротуара по лестнице к шесту, вниз в гараж и обратно на улицу', () => {
  const world = createWorld('island');
  const gate = building.entrances.find(({ id }) => id === 'town-fire-engine-2')!;
  const entrance = building.entrances.find(({ id }) => id === 'town-fire-main')!;
  Object.assign(world.player, entrance.approach);
  aim(world, entrance.at);
  expect(currentTarget(world)?.id).toBe(entrance.id);
  step(world, use, tick);
  step(world, idle, 0.75);

  const stairsX = (building.width - 2.05 + 0.06) / 2 - 0.24;
  for (const point of [at(entrance.offset, 0, -6.65), at(stairsX, 0, -6.65), at(stairsX, 0, 7.42),
    at(-1.025, 0, 7.42), at(-1.025, 0, -3.25), at(0.65, 0, -3.25), at(0.65, 0, z), upper]) walkTo(world, point);
  expect(world.player.y).toBeCloseTo(elevation);
  expect(world.player.grounded).toBe(true);

  aim(world, target);
  step(world, { ...idle, moveZ: 1 }, 0.12);
  expect(world.player.y).toBeCloseTo(elevation);
  expect(world.player.grounded).toBe(true);
  expect(currentTarget(world)).toBe(target);
  expect(actionLabel(target, world)).toBe('Спуститься по шесту');
  step(world, use, tick);
  expect(currentTarget(world)).toBeUndefined();
  expect(world.player.y).toBeCloseTo(elevation);
  step(world, { ...use, moveX: 1, jump: true }, 0.45);
  expect(world.player.x).toBeCloseTo(shaft.x);
  expect(world.player.z).toBeCloseTo(shaft.z);
  expect(world.player.y).toBeLessThan(elevation);
  expect(world.player.y).toBeGreaterThan(exit.y);
  step(world, idle, 0.95);
  expect(world.poleTime).toBeUndefined();
  expect(world.player).toMatchObject({ x: exit.x, y: exit.y, z: exit.z, grounded: true });
  aim(world, target);
  expect(currentTarget(world)?.id).not.toBe(target.id);

  for (const point of [at(gate.offset, 0, -6.4), gate.approach]) walkTo(world, point);
  expect(world.resets).toBe(0);
});

test('перекрытый бокс блокирует спуск, а сброс прерывает спуск', () => {
  const world = createWorld('island');
  Object.assign(world.player, upper);
  aim(world, target);
  const obstacle = local(x + 0.76, 0.01, z, 1.6, 1.8, 3.8);
  world.walls.push(obstacle);
  expect(currentTarget(world)).toBe(target);
  expect(actionLabel(target, world)).toBe('Спуск перекрыт');
  step(world, use, tick);
  expect(world.player).toMatchObject({ x: upper.x, y: upper.y, z: upper.z, grounded: true });
  expect(world.walls.pop()).toBe(obstacle);
  step(world, use, tick);
  expect(world.poleTime).toBe(0);
  resetPlayer(world);
  step(world, idle, tick);
  expect(world.poleTime).toBeUndefined();
  expect(world.player).toMatchObject({ x: world.map.spawn.x, z: world.map.spawn.z, grounded: true });
});

test('проём второго этажа открыт, шест и обод видимы', () => {
  const world = createWorld('island');
  expect(supportHeight(shaft, world.surfaces)).toBeCloseTo(exit.y);
  expect(supportHeight(upper, world.surfaces)).toBeCloseTo(elevation);
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    buildPublicRooms(scene);
    const pole = scene.getMeshByName(target.id)!;
    expect(pole.position.y).toBeCloseTo(firePole.pole.y + firePole.pole.height / 2);
    expect(pole.material?.name).toBe('fire-pole-yellow');
    expect(scene.getMeshByName('fire-pole-rim')?.position.y).toBeCloseTo(elevation, 1);
  } finally {
    engine.dispose();
  }
});
