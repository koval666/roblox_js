import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { cemeteryOpening } from './cemetery';
import { movePlayer, playerRadius, walk } from './collision';
import { islandBounds, islandPoint, islandSpawn, islandSurface, islandWalls } from './island';
import { buildIsland } from './islandView';
import { createWorld, resetPlayer, step } from './game';
import { createView } from './view';

test('игровая карта использует берег, ограничители и возврат к фонтану', () => {
  const world = createWorld('island');
  const engine = new NullEngine();
  try {
    const { scene } = createView(engine, world);
    expect(scene.getMeshByName('island')).toBeTruthy();
    expect(scene.getMeshByName('hill')).toBeNull();
    expect(world.player).toMatchObject(islandSpawn);
    world.player.z = islandBounds.max.z - 1;
    world.yaw = 0;
    step(world, { moveZ: 1, moveX: 0, look: 0, tilt: 0, interactions: 0 }, 0.5);
    expect(world.player.z).toBeCloseTo(islandBounds.max.z - playerRadius);
    expect(world.resets).toBe(0);
    resetPlayer(world);
    expect(world.player).toMatchObject(islandSpawn);
  } finally {
    engine.dispose();
  }
});

test('оси M01, появление рядом с фонтаном и ориентиры M02', () => {
  expect(islandPoint(290, 243)).toEqual({ x: 0, z: 0 });
  const cross = islandPoint(274, 270);
  expect(cross.x).toBeGreaterThan(0);
  expect(cross.z).toBeLessThan(0);
  expect(islandSurface(islandSpawn)).toBe('mainland');
  expect(Math.hypot(islandSpawn.x, islandSpawn.z)).toBeGreaterThan(playerRadius);
  expect(walk(islandSpawn, 1, -1, islandWalls, []).y).toBe(islandSpawn.y);
  for (const [u, v] of [[290, 243], [317, 105], [45, 430], [540, 310], [560, 412], [274, 519]]) {
    expect(islandSurface(islandPoint(u, v))).toBe('mainland');
  }
  expect(islandSurface(islandPoint(350, 62))).toBe('lake');
  expect(islandSurface(islandPoint(590, 249))).toBe('sea');
  expect(islandSurface(islandPoint(651, 218))).toBe('islet');
});

test('кромка берега относится к суше, за ней вода', () => {
  expect(islandSurface(islandPoint(547, 310))).toBe('mainland');
  expect(islandSurface(islandPoint(547.01, 310))).toBe('sea');
  expect(islandSurface(islandPoint(614, 214))).toBe('islet');
  expect(islandSurface(islandPoint(613.99, 214))).toBe('sea');
  expect(islandSurface(islandPoint(306, 63))).toBe('mainland');
  expect(islandSurface(islandPoint(306.01, 63))).toBe('lake');
});

test('границы останавливают игрока с запасом на радиус даже при пересечении угла', () => {
  const { min, max } = islandBounds;
  for (const x of [min.x, 0, max.x]) {
    for (const z of [min.z, 0, max.z]) {
      if (!x && !z) continue;
      const stop = movePlayer({ x: 0, y: 0, z: 0 }, x * 2, z * 2, islandWalls);
      expect(stop.x).toBeCloseTo(x - Math.sign(x) * playerRadius);
      expect(stop.z).toBeCloseTo(z - Math.sign(z) * playerRadius);
      expect(islandSurface(stop)).toBe('sea');
      expect(islandSurface({ x: x * 2, z: z * 2 })).toBe('outside');
    }
  }
});

test('вид сверху покрывает мир вокруг шахты, цвет каждого треугольника соответствует поверхности', () => {
  const engine = new NullEngine();
  try {
    const mesh = buildIsland(new Scene(engine));
    const positions = mesh.getVerticesData('position')!;
    const colors = mesh.getVerticesData('color')!;
    const indices = mesh.getIndices()!;
    const { min, max } = islandBounds;
    let area = 0;
    const surfaces = new Set<string>();
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * 3;
      const b = indices[i + 1] * 3;
      const c = indices[i + 2] * 3;
      const twiceArea = (positions[b] - positions[a]) * (positions[c + 2] - positions[a + 2])
        - (positions[c] - positions[a]) * (positions[b + 2] - positions[a + 2]);
      expect(twiceArea).toBeGreaterThan(0);
      area += twiceArea / 2;
      const x = (positions[a] + positions[b] + positions[c]) / 3;
      const z = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3;
      const surface = islandSurface({ x, z });
      surfaces.add(surface);
      const color = indices[i] * 4;
      expect(colors[color + 2] > colors[color + 1]).toBe(surface === 'lake' || surface === 'sea');
    }
    expect(surfaces).toEqual(new Set(['mainland', 'lake', 'islet', 'sea']));
    const { minX, maxX, minZ, maxZ } = cemeteryOpening;
    const openingArea = (maxX - minX) * (maxZ - minZ);
    expect(area).toBeCloseTo((max.x - min.x) * (max.z - min.z) - openingArea);
  } finally {
    engine.dispose();
  }
});
