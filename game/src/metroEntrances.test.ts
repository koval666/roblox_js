import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { segmentFraction } from './collision';
import { createWorld } from './game';
import { islandSurface } from './island';
import { entranceDetails, entrances, entranceWalls } from './metroEntrances';
import { buildMetroEntrances } from './metroEntrancesView';
import { roadSurfaces } from './roads';
import { localBox, type WallBox } from './structures';
import { walkAndSwim } from './swim';

const { walls, surfaces } = createWorld('island');

function go(from: Pick<WallBox, 'x' | 'y' | 'z'>, to: Pick<WallBox, 'x' | 'y' | 'z'>) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const distance = Math.hypot(dx, dz);
  const result = walkAndSwim({ ...from, verticalSpeed: 0, grounded: true, swimming: false },
    dx / distance, dz / distance, walls, surfaces, distance / 4);
  expect(result.x).toBeCloseTo(to.x);
  expect(result.y).toBeCloseTo(to.y);
  expect(result.z).toBeCloseTo(to.z);
  expect(result.grounded).toBe(true);
  expect(result.swimming).toBe(false);
  return result;
}

const approaches = [
  { front: -2.8, rear: 1.7 },
  { front: -13, rear: 10.75 },
  { front: -2.75, rear: 2.8 },
  { front: -8.75, rear: 7.5 },
];

for (const [index, entrance] of entrances.entries()) {
  test(`${entrance.name} — проход с двух сторон, цель видна с подхода`, () => {
    const { front, rear } = approaches[index];
    const at = localBox(entrance);
    for (const x of [-1, 0, 1]) {
      const start = at(x, -entrance.y, front, 0, 0, 0);
      const inside = at(x, 0, 0, 0, 0, 0);
      const end = at(x, -entrance.y, rear, 0, 0, 0);
      const there = go(go(start, inside), end);
      go(go(there, inside), start);
    }
    const actionEye = at(0, 1.2, -1.8, 0, 0, 0);
    const center = at(0, 1.2, 0, 0, 0, 0);
    expect(segmentFraction(actionEye, center, walls)).toBe(1);
  });
}

test('павильоны и подходы находятся на суше за границей проезжей части', () => {
  const { asphalt, yellow, white } = roadSurfaces();
  const roads = [...asphalt, ...yellow, ...white];
  const pads = entranceDetails.flatMap(detail => [detail.pad, ...detail.paths]);
  for (const part of [...entranceWalls, ...pads]) {
    const at = localBox(part);
    const corners = [-part.width / 2, part.width / 2].flatMap(x => [-part.depth / 2, part.depth / 2]
      .map(z => at(x, 0, z, 0, 0, 0)));
    expect(corners.every(point => islandSurface(point) === 'mainland')).toBe(true);
    const xs = corners.map(point => point.x);
    const zs = corners.map(point => point.z);
    const intersects = roads.some(road => road.minX < Math.max(...xs) && road.maxX > Math.min(...xs)
      && road.minZ < Math.max(...zs) && road.maxZ > Math.min(...zs));
    expect(intersects, JSON.stringify(part)).toBe(false);
  }
});

test('три новых навеса и детали Downtown собираются в статические меши', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    new FreeCamera('test', new Vector3(0, 8, 0), scene);
    buildMetroEntrances(scene);
    scene.render();
    expect(entranceDetails[0].shell).toHaveLength(0);
    for (const { entrance, shell } of entranceDetails.slice(1)) {
      expect(shell).toHaveLength(3);
      expect(scene.getMeshByName(`${entrance.id}-entrance`)?.isWorldMatrixFrozen).toBe(true);
    }
    for (const { id } of entrances) {
      expect(scene.getMeshByName(`${id}-glass`)?.material?.alpha).toBeLessThan(1);
      expect(scene.getMeshByName(`${id}-lights`)?.isPickable).toBe(false);
    }
  } finally {
    engine.dispose();
  }
});
