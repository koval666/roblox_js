import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { expect, test } from 'vitest';
import { blockBuildings } from './blocks';
import { bunkerEntrance } from './bunker';
import { movePlayer, walk } from './collision';
import { createWorld, step } from './game';
import { advanceVehicle } from './vehicleMotion';
import { syncVehicle } from './vehicles';
import { createView } from './view';

const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const dt = 1 / 60;
const { x, z } = bunkerEntrance;

function follow(world: ReturnType<typeof createWorld>, x: number, z: number, run = false) {
  world.yaw = 0;
  const dx = x - world.player.x;
  const dz = z - world.player.z;
  const distance = Math.hypot(dx, dz);
  const seconds = distance / (run ? 7 : 4);
  const frames = Math.ceil(seconds / dt);
  for (let frame = 0; frame < frames; frame++) {
    step(world, { ...idle, moveX: dx / distance, moveZ: dz / distance, run }, seconds / frames);
  }
  expect(world.player.x).toBeCloseTo(x);
  expect(world.player.z).toBeCloseTo(z);
  expect(world.player.grounded).toBe(true);
  expect(world.player.swimming).toBe(false);
}

test('B06: от Food Mart можно войти в бункер и выйти после закрытия стены внутри', () => {
  const world = createWorld('island');
  const bunker = world.bunker!;
  const shop = blockBuildings.find(building => building.id === 'town-food-mart')!;
  const { approach } = shop.entrances[0];
  Object.assign(world.player, approach);
  expect(bunker.progress).toBe(0);
  expect(movePlayer({ x: x - 2, y: 0.07, z }, 4, 0, world.walls).x).toBeLessThan(x);

  follow(world, x - 3.2, approach.z);
  follow(world, x - 3.2, z);
  follow(world, x + 8, z, true);
  expect(world.player.y).toBeCloseTo(0.07);
  expect(bunker.progress).toBe(0);

  follow(world, x - 3.2, z, true);
  expect(bunker.progress).toBe(1);
  follow(world, x - 3.2, approach.z);
  follow(world, approach.x, approach.z);
  expect(bunker.progress).toBe(0);
  expect(world.resets).toBe(0);
});

test('сдвижная стена не закрывается на персонаже, модель смещается вместе с коллайдером', () => {
  const world = createWorld('island');
  const { panel } = world.bunker!;
  const engine = new NullEngine();
  try {
    const { scene, sync } = createView(engine, world);
    const mesh = scene.getMeshByName(`${bunkerEntrance.id}-panel`)!;
    const closedZ = panel.z;
    expect(mesh.position.z).toBe(closedZ);
    Object.assign(world.player, { x: x + 2, z, y: 0.07 });
    follow(world, x, z);
    for (let frame = 0; frame < 30; frame++) step(world, idle, dt);
    sync();
    expect(world.bunker!.progress).toBe(1);
    expect(panel.z).toBeLessThan(closedZ - panel.width);
    expect(mesh.position.z).toBe(panel.z);
    expect(createWorld('island').bunker!.panel.z).toBe(closedZ);
  } finally {
    engine.dispose();
  }
});

test('городской тоннель остаётся проезжим, прежний подъём над ним проходим пешком', () => {
  const world = createWorld('island');
  const roadZ = z + 29;
  const car = world.vehicles.find(vehicle => vehicle.id === 'van-west')!;
  for (const [start, end] of [[x - 4, x + 35], [x + 35, x - 4]]) {
    Object.assign(car, { x: start, y: 0, z: roadZ, yaw: Math.sign(end - start) * Math.PI / 2, speed: 16 });
    syncVehicle(car);
    advanceVehicle(car, 0, 1, Math.abs(end - start) / car.speed, world.walls, world.surfaces, world.groundSize);
    expect(car.x).toBeCloseTo(end);
    expect(car.y).toBeCloseTo(0);
    expect(car.z).toBeCloseTo(roadZ);
  }
  const walker = walk({ x: x + 15.5, y: 0, z: roadZ - 26 }, 0, 26, world.walls, world.surfaces, 6.5);
  expect(walker.z).toBeCloseTo(roadZ);
  expect(walker.y).toBeCloseTo(5);
});
