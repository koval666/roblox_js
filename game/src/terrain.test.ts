import { Ray } from '@babylonjs/core/Culling/ray';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { supportHeight, walk } from './collision';
import { createWorld } from './game';
import { islandSpawn, islandSurface, isletHome } from './island';
import { buildIsland } from './islandView';
import { loadMap } from './map';
import { plots, roadSurfaces } from './roads';
import { buildStreet } from './streetView';
import { terrainSlopes, terrainWalls } from './terrain';
import { buildTerrain } from './terrainView';

const slopes = terrainSlopes.map(slope => ({ ...slope, surface: 'slope' as const }));
const walls = [...slopes, ...terrainWalls];

test('склоны, просеки и стыки соседних секторов проходимы в обе стороны', () => {
  const world = createWorld('island');
  function thereAndBack(x: number, z: number, dx: number, dz: number, peak = 0) {
    const start = { x, y: 0, z };
    const duration = Math.hypot(dx, dz) / 4;
    const end = walk(start, dx, dz, world.walls, world.surfaces, duration);
    expect(end.x).toBeCloseTo(x + dx);
    expect(end.z).toBeCloseTo(z + dz);
    expect(end.y).toBeCloseTo(peak);
    expect(end.grounded).toBe(true);
    const back = walk(end, -dx, -dz, world.walls, world.surfaces, duration);
    expect(back.x).toBeCloseTo(x);
    expect(back.z).toBeCloseTo(z);
    expect(back.y).toBeCloseTo(0);
    expect(back.grounded).toBe(true);
  }
  thereAndBack(-184, 150, 41, 0, 18);
  thereAndBack(-146.5, 90, 0, 115);
  thereAndBack(127, -180, 0, -39, 5);
  thereAndBack(187, -165, 0, -74);
  thereAndBack(196, -165, 0, -96);
  thereAndBack(-180, 0, 0, 16);
  thereAndBack(169, 231, 0, 41);
  for (const z of [-255, 253]) thereAndBack(-10, z, 20, 0);
  for (const x of [-210, 210]) thereAndBack(x, -10, 0, 20);
});

test('дороги, тротуары и жилые участки свободны от склонов и стволов', () => {
  const surfaces = roadSurfaces();
  const clear = [...surfaces.asphalt, ...surfaces.sidewalks, ...surfaces.white, ...surfaces.yellow];
  for (const { x, z } of [...plots, isletHome]) {
    clear.push({ minX: x - 12, maxX: x + 12, minZ: z - 12, maxZ: z + 12 });
  }
  for (const { x, z, width, depth, yaw } of walls) {
    const cos = Math.abs(Math.cos(yaw));
    const sin = Math.abs(Math.sin(yaw));
    const dx = (width * cos + depth * sin) / 2;
    const dz = (width * sin + depth * cos) / 2;
    expect(clear.find(rect => x + dx > rect.minX && x - dx < rect.maxX
      && z + dz > rect.minZ && z - dz < rect.maxZ), `(${x}, ${z})`).toBeUndefined();
  }
});

test('видимые склоны совпадают с опорой, все деревья касаются суши', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const map = loadMap({ spawn: islandSpawn, objects: terrainSlopes });
    buildStreet(scene, map);
    const ground = scene.meshes.slice();
    buildTerrain(scene);
    expect(scene.meshes.length).toBe(ground.length + 1);
    const forest = scene.getMeshByName('terrain-trees')!;
    for (const { x, y, z, height } of terrainWalls) {
      const ray = new Ray(new Vector3(x, 40, z), Vector3.Down());
      const top = Math.max(0, ...ground.map(mesh => ray.intersectsMesh(mesh).pickedPoint?.y ?? 0));
      expect(['mainland', 'islet']).toContain(islandSurface({ x, z }));
      expect(top).toBeCloseTo(supportHeight({ x, y: Infinity, z }, slopes), 4);
      expect(y).toBeLessThan(top);
      expect(y + height).toBeGreaterThan(top);
      const horizontal = new Ray(new Vector3(x - 1, top + 1, z), Vector3.Right(), 2);
      expect(horizontal.intersectsMesh(forest).hit).toBe(true);
    }
  } finally {
    engine.dispose();
  }
});

test('у F и у озера песок доходит до воды, по другую сторону от пляжа остаётся луг', () => {
  const engine = new NullEngine();
  try {
    const mesh = buildIsland(new Scene(engine));
    const colors = mesh.getVerticesData('color')!;
    const indices = mesh.getIndices()!;
    function sand(x: number, z: number) {
      const ray = new Ray(new Vector3(x, 1, z), Vector3.Down());
      const hit = ray.intersectsMesh(mesh);
      expect(hit.hit).toBe(true);
      const index = indices[hit.faceId * 3] * 4;
      return colors[index] > colors[index + 1];
    }
    expect(sand(169, 239)).toBe(false);
    expect(sand(169, 250)).toBe(true);
    expect(sand(169, 271)).toBe(true);
    expect(sand(169, 273)).toBe(false);
    expect(sand(-180, 15)).toBe(true);
    expect(sand(-180, 17)).toBe(false);
    expect(sand(-180, 91)).toBe(true);
  } finally {
    engine.dispose();
  }
});
