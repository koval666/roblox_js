import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Ray } from '@babylonjs/core/Culling/ray';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { createWorld } from './game';
import { findInteraction } from './interaction';
import { islandPoint, islandSurface } from './island';
import { beachPath, courts, outdoorSeats, outdoorWalls, paddock, pier } from './outdoors';
import { buildOutdoors } from './outdoorsView';
import { endRest, startRest } from './rest';
import { roadNodes } from './roads';
import { walkAndSwim } from './swim';

const world = createWorld('island');
const point = (x: number, z: number) => ({ x, z });

function roundTrip(start: ReturnType<typeof point>, ...waypoints: ReturnType<typeof point>[]) {
  let walker = { ...start, y: 0, grounded: true, swimming: false, verticalSpeed: 0 };
  for (const target of [...waypoints, ...[start, ...waypoints.slice(0, -1)].reverse()]) {
    const dx = target.x - walker.x;
    const dz = target.z - walker.z;
    const distance = Math.hypot(dx, dz);
    walker = walkAndSwim(walker, dx / distance, dz / distance, world.walls, world.surfaces, distance / 4);
    const leg = `к точке (${target.x}, ${target.z})`;
    expect(walker.x, leg).toBeCloseTo(target.x);
    expect(walker.z, leg).toBeCloseTo(target.z);
    expect(walker.swimming, leg).toBe(false);
  }
}

test('от выезда конюшни можно пройти в западный проём загона и выйти через восточный', () => {
  roundTrip(point(36, 116), point(48.5, 116), point(50.5, 124.5), point(69.25, 124.5), point(69.25, 116),
    point(paddock.x, 116), point(paddock.x, 106), point(96, 106));
});

test('у площадок открыт внутренний проезд, с него есть доступ ко всем четырём площадкам', () => {
  for (const court of courts) roundTrip(point(-98, -80), point(-120, -80), court);
});

test('есть отдельная тропа от жилой дороги на пляж, у пирса свободны центр и конец настила', () => {
  const lastDry = islandPoint(560, 412);
  expect(islandSurface(lastDry)).toBe('mainland');
  expect(islandSurface({ ...lastDry, z: lastDry.z + 4 })).toBe('sea');
  roundTrip(beachPath[0], ...beachPath.slice(1), lastDry);
  roundTrip(roadNodes['shore-pier'], point(pier.x, pier.z + 10.55));
});

test('с пляжа можно зайти в море и вернуться к дощатой дорожке', () => {
  const start = { ...islandPoint(560, 412), y: 0, grounded: true, swimming: false, verticalSpeed: 0 };
  const water = walkAndSwim(start, 0, 1, world.walls, world.surfaces, 1.5);
  expect(water.swimming).toBe(true);
  const shore = walkAndSwim(water, 0, -1, world.walls, world.surfaces, 2.5);
  expect(shore.swimming).toBe(false);
  expect(shore.z).toBeLessThanOrEqual(start.z);
});

test('у терминала доступны обе двери и путь с тротуара на перрон', () => {
  roundTrip(point(19.75, -74), point(19.75, -96), point(14.3, -96));
  roundTrip(point(19.75, -74), point(19.75, -87), point(14.3, -87));
  roundTrip(point(19.75, -74), point(14.3, -78), point(-8.7, -78), point(-8.7, -105),
    point(-26, -105), point(-35.5, -105.3));
});

test('наружные препятствия и скамейки входят в мир острова, со всех скамеек можно встать', () => {
  expect(outdoorWalls.every(wall => world.walls.includes(wall))).toBe(true);
  const sandbox = createWorld();
  for (const seat of outdoorSeats) {
    expect(world.targets).toContain(seat);
    expect(sandbox.targets).not.toContain(seat);
    const dx = Math.sin(seat.yaw);
    const dz = Math.cos(seat.yaw);
    const player = { x: seat.x + 1.7 * dx, y: seat.collider.y, z: seat.z + 1.7 * dz, yaw: seat.yaw + Math.PI };
    expect(findInteraction(player, world.targets, world.walls)?.id).toBe(seat.id);
    startRest(player, seat);
    expect(player).toMatchObject({ x: seat.x, y: seat.collider.y, z: seat.z, yaw: seat.yaw });
    expect(endRest(player, seat, world.walls)).toBe(true);
    expect(Math.hypot(player.x - seat.x, player.z - seat.z)).toBeGreaterThan(0.9);
  }
});

test('модели открытых зон собраны отдельными статическими пакетами', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    new FreeCamera('test', new Vector3(0, 5, 0), scene);
    buildOutdoors(scene);
    scene.render();
    expect(scene.meshes).toHaveLength(5);
    expect(scene.meshes.every(mesh => mesh.isWorldMatrixFrozen && !mesh.isPickable)).toBe(true);
    const dock = scene.getMeshByName('pier-details')!;
    const ray = new Ray(new Vector3(pier.x, 5, pier.z + 0.3), Vector3.Down());
    expect(ray.intersectsMesh(dock).pickedPoint?.y).toBeCloseTo(pier.height + 0.015);
  } finally {
    engine.dispose();
  }
});
