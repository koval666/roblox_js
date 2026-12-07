import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { expect, test } from 'vitest';
import { enterCar } from './driving';
import { createWorld, currentTarget, resetPlayer, step, type World } from './game';
import { islandPoint, islandSurface, isletHome } from './island';
import { isletPier, pier } from './outdoors';
import { roadNodes } from './roads';
import { canDriveOnIsland } from './swim';
import { syncVehicle } from './vehicles';
import { createView } from './view';

const dt = 1 / 60;
const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const forward = { ...idle, moveZ: 1 };

function goTo(world: World, target: ReturnType<typeof islandPoint>) {
  const { player } = world;
  const transitions = [`${islandSurface(player)}:${player.swimming}`];
  const startDistance = Math.hypot(target.x - player.x, target.z - player.z);
  for (let i = 0; i < Math.ceil(startDistance * 60 / 3.2) + 10; i++) {
    const dx = target.x - player.x;
    const dz = target.z - player.z;
    if (Math.hypot(dx, dz) < 0.07) break;
    world.yaw = Math.atan2(dx, dz);
    step(world, forward, dt);
    const state = `${islandSurface(player)}:${player.swimming}`;
    if (state !== transitions.at(-1)) transitions.push(state);
  }
  expect(Math.hypot(target.x - player.x, target.z - player.z), `путь к (${target.x}, ${target.z})`)
    .toBeLessThan(0.07);
  return transitions;
}

test('от дороги к пирсу можно переплыть пролив, пройти по острову и вернуться тем же ходом', () => {
  const world = createWorld('island');
  const shore = roadNodes['shore-pier'];
  Object.assign(world.player, roadNodes['ring-pier-junction']);
  expect(goTo(world, shore)).toEqual(['mainland:false']);
  expect(goTo(world, islandPoint(651, 218))).toEqual(['mainland:false', 'sea:true', 'islet:false']);
  expect(goTo(world, islandPoint(651, 235))).toEqual(['islet:false']);
  expect(goTo(world, islandPoint(651, 218))).toEqual(['islet:false']);
  expect(goTo(world, shore)).toEqual(['islet:false', 'sea:true', 'mainland:false']);
  expect(goTo(world, roadNodes['ring-pier-junction'])).toEqual(['mainland:false']);
  expect(world.resets).toBe(0);
});

test('с кольца через пирс можно добраться до островного дома, зайти в комнаты и вернуться', () => {
  const world = createWorld('island');
  const junction = roadNodes['ring-pier-junction'];
  const shore = roadNodes['shore-pier'];
  const pierEnd = { x: pier.x, z: pier.z + pier.depth / 2 };
  const pierTip = { ...pierEnd, z: pierEnd.z - 1 };
  const mainlandWater = { ...pierEnd, z: pierEnd.z + 2 };
  const isletWater = { x: isletPier.x, z: isletPier.z - isletPier.depth / 2 - 2 };
  const entrance = { x: isletHome.x, z: isletHome.z - 6 };
  Object.assign(world.player, junction);
  expect(goTo(world, shore)).toEqual(['mainland:false']);
  expect(goTo(world, pierTip)).toEqual(['mainland:false', 'sea:false']);
  expect(world.player).toMatchObject({ swimming: false, y: pier.height });
  expect(goTo(world, mainlandWater)).toEqual(['sea:false', 'sea:true']);
  expect(goTo(world, isletWater)).toEqual(['sea:true']);
  expect(goTo(world, isletPier)).toEqual(['sea:true', 'sea:false']);
  expect(world.player).toMatchObject({ swimming: false, y: isletPier.height });
  expect(goTo(world, entrance)).toEqual(['sea:false', 'islet:false']);
  const door = currentTarget(world);
  expect(door).toMatchObject({ id: isletHome.id, kind: 'door', isOpen: false });
  const action = { ...idle, interactions: 1 };
  step(world, action, 0.5);
  expect(door).toMatchObject({ isOpen: true, progress: 1 });

  goTo(world, isletHome);
  goTo(world, { x: isletHome.x - 3, z: isletHome.z });
  goTo(world, isletHome);
  const { tables: [{ items: [book] }] } = world.furnished.find(home => home.house.id === isletHome.id)!;
  const aisle = { x: isletHome.x + 3.07, z: isletHome.z };
  goTo(world, aisle);
  goTo(world, { x: aisle.x, z: isletHome.z + 1.02 });
  world.yaw = Math.atan2(book.x - world.player.x, book.z - world.player.z);
  expect(currentTarget(world)).toBe(book);
  step(world, action, dt);
  expect(world.player.held).toBe(book);
  step(world, action, dt);
  expect(world.player.held).toBeUndefined();

  goTo(world, aisle);
  goTo(world, isletHome);
  goTo(world, entrance);
  expect(goTo(world, isletPier)).toEqual(['islet:false', 'sea:false']);
  expect(goTo(world, isletWater)).toEqual(['sea:false', 'sea:true']);
  expect(goTo(world, mainlandWater)).toEqual(['sea:true']);
  expect(goTo(world, pierTip)).toEqual(['sea:true', 'sea:false']);
  expect(goTo(world, shore)).toEqual(['sea:false', 'mainland:false']);
  expect(goTo(world, junction)).toEqual(['mainland:false']);
  expect(world.resets).toBe(0);
});

test('в бассейне можно плыть, машина остаётся на берегу', () => {
  const world = createWorld('island');
  Object.assign(world.player, { x: -15, z: 0 });
  step(world, idle, dt);
  expect(world.player.swimming).toBe(true);
  expect(canDriveOnIsland({ ...world.vehicles[0].collider, x: -15, z: 0 })).toBe(false);
  goTo(world, { x: -9, z: 0 });
  expect(world.player.swimming).toBe(false);
});

test('на озере персонаж держится на поверхности, не прыгает из воды и выходит на сушу', () => {
  const world = createWorld('island');
  Object.assign(world.player, islandPoint(304, 63));
  world.yaw = 0;
  step(world, { ...forward, jump: true }, 0.55);
  expect(islandSurface(world.player)).toBe('lake');
  expect(world.player).toMatchObject({ grounded: false, swimming: false });
  step(world, forward, 0.5);
  expect(world.player).toMatchObject({ y: 0, swimming: true, verticalSpeed: 0 });
  const before = { ...world.player };
  step(world, { ...idle, jump: true }, 1);
  expect(world.player).toMatchObject({ x: before.x, y: 0, z: before.z, swimming: true, verticalSpeed: 0 });
  expect(goTo(world, islandPoint(384, 63))).toEqual(['lake:true', 'mainland:false']);
  step(world, { ...idle, jump: true }, dt);
  expect(world.player.y).toBeGreaterThan(0);
});

test('настил над водой служит опорой, с края можно сойти в воду, возврат убирает позу плавания', () => {
  const world = createWorld('island');
  const start = islandPoint(590, 249);
  const deck = { ...start, y: 0, yaw: 0, width: 3, height: 0.1, depth: 3, surface: 'flat' as const };
  world.walls.push(deck);
  world.surfaces.push(deck);
  Object.assign(world.player, start);
  step(world, idle, dt);
  expect(world.player).toMatchObject({ y: 0.1, swimming: false });
  world.yaw = 0;
  step(world, forward, 1);
  expect(world.player).toMatchObject({ y: 0, swimming: true });
  resetPlayer(world);
  expect(world.player).toMatchObject({ ...world.map.spawn, swimming: false });
});

test.each([[533, 310], [299, 63]])('машина тормозит перед водой около (%s, %s), задний ход остаётся доступным', (u, v) => {
  const world = createWorld('island');
  const [car] = world.vehicles;
  const start = islandPoint(u, v);
  Object.assign(car, start, { y: 0, yaw: 0 });
  syncVehicle(car);
  enterCar(world, car);
  for (let i = 0; i < 180; i++) step(world, forward, dt);
  expect(car.speed).toBe(0);
  expect(car.z).toBeGreaterThan(start.z + 1);
  expect(canDriveOnIsland(car.collider)).toBe(true);
  expect(canDriveOnIsland({ ...car.collider, z: car.z + 0.2 })).toBe(false);
  const stop = car.z;
  step(world, { ...idle, moveZ: -1 }, 0.5);
  expect(car.z).toBeLessThan(stop);
  expect(world.resets).toBe(0);
});

test('край озера под бортами блокирует машину даже при сухих углах кузова', () => {
  // Верхняя острая оконечность озера в (347, 37) помещается между углами.
  const center = islandPoint(347, 36.5);
  for (const v of [35.5, 37.5]) {
    for (const u of [344.5, 349.5]) {
      expect(islandSurface(islandPoint(u, v))).toBe('mainland');
    }
  }
  expect(canDriveOnIsland({ ...center, y: 0, yaw: 0, width: 2, depth: 5, height: 1 })).toBe(false);
});

test('в воде голова и переносимый предмет над поверхностью, тень на дне скрыта', () => {
  const world = createWorld('island');
  const [table] = createWorld().tables;
  const [book] = table.items;
  world.tables.push(table);
  const engine = new NullEngine();
  try {
    const { scene, sync } = createView(engine, world);
    Object.assign(world.player, islandPoint(590, 249), { held: book });
    step(world, idle, dt);
    sync(undefined, dt);
    expect(world.player.held).toBe(book);
    const item = scene.getTransformNodeByName(book.id)!;
    expect(item.parent?.name).toBe('rightArm');
    item.computeWorldMatrix(true);
    expect(item.absolutePosition.y).toBeGreaterThan(0);
    expect(scene.getMeshByName('shade')!.isEnabled()).toBe(false);
    const head = scene.getMeshByName('head')!;
    head.computeWorldMatrix(true);
    expect(head.getBoundingInfo().boundingBox.centerWorld.y).toBeGreaterThan(0);
  } finally {
    engine.dispose();
  }
});
