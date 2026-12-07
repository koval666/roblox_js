import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Ray } from '@babylonjs/core/Culling/ray';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { movePlayer, supportHeight, walk } from './collision';
import { findInteraction } from './interaction';
import { islandSpawn } from './island';
import { parkPoolBounds, parkPoolSlide, parkSeats, parkSlideChute, parkWalls, parkWaterAt } from './park';
import { buildPark } from './parkView';
import { endRest, startRest } from './rest';
import { roadSurfaces } from './roads';

const supports = parkWalls.filter(wall => wall.surface);

test('входы с обеих улиц ведут к фонтану и обратно, чаша удерживает на площади', () => {
  const street = { x: 0, y: 0, z: -8.3 };
  const avenue = { x: 19.2, y: 0, z: 0 };
  const fromStreet = movePlayer(street, 0, 9, parkWalls);
  const fromAvenue = movePlayer(avenue, -20, 0, parkWalls);
  expect(fromStreet.z).toBeCloseTo(-4.1, 0);
  expect(fromAvenue.x).toBeCloseTo(4.1, 0);
  expect(movePlayer({ ...street, ...fromStreet }, 0, street.z - fromStreet.z, parkWalls).z).toBeCloseTo(street.z);
  expect(movePlayer({ ...avenue, ...fromAvenue }, avenue.x - fromAvenue.x, 0, parkWalls).x).toBeCloseTo(avenue.x);

  const facingBasin = movePlayer(islandSpawn, -6, 6, parkWalls);
  expect(Math.hypot(facingBasin.x, facingBasin.z)).toBeGreaterThan(3.1);
  expect(movePlayer(islandSpawn, 0.4, 0, parkWalls)).toEqual({ x: 4.4, z: -4 });
  expect(movePlayer({ x: 4.4, y: 0, z: -4 }, 0, 8, parkWalls)).toEqual({ x: 4.4, z: 4 });
});

test('модели парка не перекрывают проезжую часть и тротуары', () => {
  const { asphalt, sidewalks } = roadSurfaces();
  for (const { x, z, width, depth, yaw } of parkWalls) {
    const sin = Math.abs(Math.sin(yaw));
    const cos = Math.abs(Math.cos(yaw));
    const dx = (width * cos + depth * sin) / 2;
    const dz = (width * sin + depth * cos) / 2;
    expect([...asphalt, ...sidewalks].find(rect =>
      x + dx > rect.minX && x - dx < rect.maxX && z + dz > rect.minZ && z - dz < rect.maxZ,
    ), `(${x}, ${z})`).toBeUndefined();
  }
});

test('открытые подходы к скамейкам и качелям позволяют сесть и выйти вперёд', () => {
  for (const seat of parkSeats) {
    const sin = Math.sin(seat.yaw);
    const cos = Math.cos(seat.yaw);
    const player = { x: seat.x + 1.7 * sin, z: seat.z + 1.7 * cos, y: 0, yaw: seat.yaw + Math.PI };
    expect(findInteraction(player, parkSeats, parkWalls)).toBe(seat);
    startRest(player, seat);
    expect(player).toEqual({ x: seat.x, y: 0, z: seat.z, yaw: seat.yaw });
    expect(endRest(player, seat, parkWalls)).toBe(true);
    expect(Math.hypot(player.x - seat.x, player.z - seat.z)).toBeGreaterThan(seat.collider.depth / 2 + 0.6);
  }
});

test('в бассейн можно зайти с дорожки или спуститься с горки', () => {
  const { maxX } = parkPoolBounds;
  const entering = { x: maxX + 1.1, y: 0, z: 4.7 };
  expect(parkWaterAt(entering)).toBe(false);
  expect(parkWaterAt(walk(entering, -3, 0, parkWalls, supports, 0.75))).toBe(true);

  const { x, baseZ, top } = parkPoolSlide;
  const feet = { x, y: 0, z: baseZ + 5.4 };
  const platform = walk(feet, 0, -5.4, parkWalls, supports, 1.35);
  expect(platform.z).toBeCloseTo(baseZ);
  expect(platform.y).toBeCloseTo(top);
  expect(parkWaterAt(platform)).toBe(false);
  const landing = walk(platform, 0, -6.5, parkWalls, supports, 2);
  expect(landing.z).toBeCloseTo(baseZ - 6.5);
  expect(parkWaterAt(landing)).toBe(true);
  const deck = walk(landing, maxX - x + 1.2, 0, parkWalls, supports, 3);
  expect(deck.x).toBeGreaterThan(maxX);
  expect(parkWaterAt(deck)).toBe(false);
});

test('чаша и бассейн видны сверху, струи с каплями рисуются пакетами', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const camera = new FreeCamera('test', new Vector3(4, 5, -4), scene);
    camera.setTarget(Vector3.Zero());
    buildPark(scene);
    scene.render();
    expect(scene.meshes).toHaveLength(5);
    expect(scene.meshes.every(mesh => !mesh.isPickable)).toBe(true);
    const stone = scene.getMeshByName('town-park')!;
    const water = scene.getMeshByName('town-park-water')!;
    const down = (x: number, z: number) => new Ray(new Vector3(x, 8, z), Vector3.Down());
    expect(down(3.34, 0).intersectsMesh(stone).pickedPoint?.y).toBeCloseTo(0.68);
    expect(down(2, 0).intersectsMesh(water).pickedPoint?.y).toBeCloseTo(0.49);
    expect(down(-14, 1).intersectsMesh(water).pickedPoint?.y).toBeCloseTo(0.136);
    const { x, z } = parkSlideChute;
    expect(down(x, z).intersectsMesh(stone).pickedPoint?.y).toBeCloseTo(supportHeight({ x, z, y: Infinity }, supports));
    expect(scene.getMeshByName('town-fountain-spray')?.getTotalVertices()).toBe(108);
  } finally {
    engine.dispose();
  }
});
