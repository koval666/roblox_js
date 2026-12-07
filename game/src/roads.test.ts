import { describe, expect, it } from 'vitest';
import { islandPoint, islandSurface } from './island';
import { plots, roadNodes, roads, roadSurfaces, type RoadRect } from './roads';

type Point = ReturnType<typeof islandPoint>;

function contains(rect: RoadRect, { x, z }: Point) {
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

function overlaps(a: RoadRect, b: RoadRect) {
  return a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;
}

describe('городские улицы и кольцо', () => {
  const { asphalt, sidewalks, yellow, white } = roadSurfaces();
  const paved = [...asphalt, ...yellow, ...white];

  it('пересекает главные улицы в узле у фонтана и соблюдает ширину по схеме', () => {
    expect(roadNodes['town-cross']).toEqual({ x: 27, z: -16 });
    expect(roads.find(road => road.id === 'town-avenue')).toMatchObject({ width: 12, lanes: 4, sidewalk: 2.5 });
    expect(roads.find(road => road.id === 'town-street')).toMatchObject({ width: 12, lanes: 4, sidewalk: 2.5 });
    expect(sidewalks.some(rect => contains(rect, { x: 34, z: 10 }))).toBe(true);
    expect(sidewalks.some(rect => contains(rect, { x: 36, z: 10 }))).toBe(false);
    expect(yellow.some(rect => contains(rect, { x: 27.2, z: 10 }))).toBe(true);
    expect(white.some(rect => contains(rect, { x: 30, z: 13 }))).toBe(true);
    for (const rect of [...sidewalks, ...yellow, ...white]) {
      expect(overlaps(rect, { minX: 21, maxX: 33, minZ: -22, maxZ: -10 })).toBe(false);
    }
  });

  it('сшивает кольцо, улицы и подъезды непрерывным покрытием', () => {
    for (const road of roads) {
      for (let i = 1; i < road.points.length; i++) {
        const a = road.points[i - 1];
        const b = road.points[i];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        expect(dx === 0).not.toBe(dz === 0);
        const count = Math.ceil(Math.hypot(dx, dz));
        for (let j = 0; j <= count; j++) {
          const point = { x: a.x + dx * j / count, z: a.z + dz * j / count };
          expect(paved.some(rect => contains(rect, point)), road.id).toBe(true);
        }
      }
    }
    for (const point of Object.values(roadNodes)) {
      expect(paved.some(rect => contains(rect, point))).toBe(true);
    }
    expect(paved.some(rect => contains(rect, { x: -101, z: -166 }))).toBe(true);
  });

  it('не накладывает площадки друг на друга и оставляет их на суше', () => {
    const patches = [...paved, ...sidewalks];
    for (const [i, rect] of patches.entries()) {
      expect(rect.minX).toBeLessThan(rect.maxX);
      expect(rect.minZ).toBeLessThan(rect.maxZ);
      expect(patches.slice(i + 1).some(other => overlaps(rect, other))).toBe(false);
      for (const x of [rect.minX, rect.maxX]) {
        for (const z of [rect.minZ, rect.maxZ]) {
          expect(islandSurface({ x, z }), `(${x}, ${z})`).toBe('mainland');
        }
      }
    }
  });

  it('выводит отдельный подъезд к фасаду каждого участка', () => {
    expect(plots).toHaveLength(22);
    expect(new Set(plots.map(plot => plot.id)).size).toBe(plots.length);
    for (const { id, x, z, yaw } of plots) {
      const road = roads.find(road => road.id === `driveway-${id}`)!;
      const [join, end] = road.points;
      expect(end.x).toBeCloseTo(x - 6 * Math.sin(yaw));
      expect(end.z).toBeCloseTo(z - 6 * Math.cos(yaw));
      expect(paved.some(rect => contains(rect, { x, z })), id).toBe(false);
      expect(roads.some(other => other !== road && other.points.slice(1).some((b, i) => {
        const a = other.points[i];
        return a.x === b.x
          ? a.x === join.x && join.z >= Math.min(a.z, b.z) && join.z <= Math.max(a.z, b.z)
          : a.z === join.z && join.x >= Math.min(a.x, b.x) && join.x <= Math.max(a.x, b.x);
      })), id).toBe(true);
    }
  });
});
