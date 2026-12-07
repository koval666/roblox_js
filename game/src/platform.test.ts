import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { segmentFraction, walk } from './collision';
import { findInteraction } from './interaction';
import { carriageDoor, createPlatform } from './platform';
import { buildPlatforms } from './platformView';
import { endRest, startRest } from './rest';

const platform = createPlatform('downtown', 'Downtown', '#3676B2', 43, -19);
const spawn = { x: platform.x, y: platform.y, z: platform.z - 3, yaw: platform.yaw };
const move = (from: Pick<typeof spawn, 'x' | 'y' | 'z'>, dx: number, dz: number) =>
  walk(from, dx, dz, platform.walls, platform.surfaces, 0, platform.y);

test('пассажир идёт прямо с платформы к первому сиденью и выходит через тот же проём', () => {
  const player = { ...spawn, ...move(spawn, 0, 5.22) };
  const [seat] = platform.seats;
  expect(player).toMatchObject({ x: platform.x, y: -12 });
  expect(player.z).toBeCloseTo(platform.z + 2.22);
  expect(findInteraction(player, platform.seats, platform.walls)).toBe(seat);

  startRest(player, seat);
  expect(player).toMatchObject({ x: seat.x, z: seat.z, yaw: Math.PI });
  expect(endRest(player, seat, platform.walls)).toBe(true);
  expect(player.z).toBeLessThan(seat.z);
  const returned = move(player, 0, spawn.z - player.z);
  expect(returned).toMatchObject({ x: spawn.x, y: spawn.y });
  expect(returned.z).toBeCloseTo(spawn.z);
});

test('боковые места доступны из прохода и у каждого можно встать', () => {
  const aisle = move(spawn, 0, 4.68);
  for (const seat of platform.seats.slice(1)) {
    const player = { ...move(aisle, seat.x - aisle.x, 0), yaw: 0 };
    expect(player.x).toBeCloseTo(seat.x);
    expect(findInteraction(player, platform.seats, platform.walls)).toBe(seat);
    startRest(player, seat);
    expect(endRest(player, seat, platform.walls)).toBe(true);
    expect(player.x).toBeCloseTo(seat.x);
    expect(player.z).toBeLessThan(seat.z);
  }
});

test('выход перед лестницей виден с платформы, а шаги поднимают на площадку', () => {
  const exit = { id: 'exit', x: platform.x, y: platform.y + 1.2, z: platform.z - 5 };
  expect(findInteraction({ ...spawn, yaw: Math.PI }, [exit], platform.walls)).toBe(exit);
  const landing = move(spawn, 0, platform.exit.landing.z - spawn.z);
  expect(landing.z).toBeCloseTo(platform.exit.landing.z);
  expect(landing.y).toBeCloseTo(platform.y + platform.exit.landing.height);
});

test('за пределами проёма стенка вагона блокирует ходьбу и скрывает сиденье', () => {
  const beside = move(spawn, 2.7, 0);
  const wall = move(beside, 0, 5);
  expect(wall.z).toBeLessThan(platform.z + carriageDoor.z);
  expect(findInteraction({ ...wall, yaw: 0 }, platform.seats, platform.walls)).toBeUndefined();
  expect(move(spawn, -20, 0).x).toBeGreaterThan(platform.x - platform.room.floor.width / 2);
});

test('задняя стенка ограничивает камеру, а спинка центрального кресла оставляет обзор на дверь', () => {
  const [{ collider }] = platform.seats;
  const target = { x: collider.x, y: collider.y + 1, z: collider.z };
  const pitch = 0.14;
  const dy = 8.2 * Math.sin(pitch);
  const dz = 8.2 * Math.cos(pitch);
  const fraction = segmentFraction(target, { ...target, y: target.y + dy, z: target.z + dz },
    platform.walls.filter(wall => wall !== collider), 0.2);
  const camera = { ...target, y: target.y + dy * fraction, z: target.z + dz * fraction };
  const door = { x: platform.x, y: platform.y + 1.4, z: platform.z + carriageDoor.z };
  expect(camera.z).toBeGreaterThan(collider.z + collider.depth / 2 - 0.02);
  expect(camera.z).toBeLessThan(platform.car.back.z - platform.car.back.depth / 2);
  expect(segmentFraction(camera, door, platform.walls)).toBe(1);
});

test('две створки перекрывают проём выбранной станции и снова полностью освобождают его', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const lake = createPlatform('lake', 'Lake Madison', '#328963', -94, 105);
    const sync = buildPlatforms(scene, [platform, lake]);
    function opening(station: typeof platform) {
      const left = scene.getMeshByName(`${station.id}-door-left`)!;
      const right = scene.getMeshByName(`${station.id}-door-right`)!;
      left.computeWorldMatrix(true);
      right.computeWorldMatrix(true);
      return right.getBoundingInfo().boundingBox.minimumWorld.x - left.getBoundingInfo().boundingBox.maximumWorld.x;
    }

    expect(opening(platform)).toBeGreaterThan(carriageDoor.width);
    sync(platform.id, 0.5);
    expect(opening(platform)).toBeCloseTo(carriageDoor.width / 2, 1);
    sync(platform.id, 1);
    expect(opening(platform)).toBeLessThan(0.04);
    expect(opening(lake)).toBeGreaterThan(carriageDoor.width);
    sync(lake.id, 1);
    expect(opening(lake)).toBeLessThan(0.04);
    expect(opening(platform)).toBeGreaterThan(carriageDoor.width);
    sync(undefined, 0);
    expect(opening(lake)).toBeGreaterThan(carriageDoor.width);
  } finally {
    engine.dispose();
  }
});
