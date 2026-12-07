import { describe, expect, it } from 'vitest';
import { blockBuildings, blockGround, blockPlane, blockShelters, blockSurfaces, blockWalls, cafeSeats } from './blocks';
import { startRest, endRest } from './rest';
import { findInteraction } from './interaction';
import { movePlayer, segmentFraction } from './collision';
import { islandSpawn, islandSurface } from './island';
import { roadNodes, roadSurfaces, type RoadRect } from './roads';
import type { WallBox } from './structures';
import { walkAndSwim } from './swim';

function footprint({ x, z, yaw, width, depth }: WallBox): RoadRect {
  const halfX = (width * Math.abs(Math.cos(yaw)) + depth * Math.abs(Math.sin(yaw))) / 2;
  const halfZ = (width * Math.abs(Math.sin(yaw)) + depth * Math.abs(Math.cos(yaw))) / 2;
  return { minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ };
}

function overlaps(a: RoadRect, b: RoadRect) {
  return Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > 1e-8
    && Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > 1e-8;
}

describe('черновая застройка острова', () => {
  it('на террасе можно занять каждый стул и выйти сбоку от столика', () => {
    expect(cafeSeats).toHaveLength(4);
    for (const seat of cafeSeats) {
      const player = { x: seat.x, y: 0, z: seat.z + 1.6, yaw: Math.PI };
      expect(findInteraction(player, cafeSeats, blockWalls)).toBe(seat);
      startRest(player, seat);
      expect(endRest(player, seat, blockWalls)).toBe(true);
      expect(Math.abs(player.z - seat.z)).toBeGreaterThan(1);
    }
  });

  it('держит здания, площадки и опоры в стороне от проезжей части', () => {
    const { asphalt, yellow, white } = roadSurfaces();
    const road = [...asphalt, ...yellow, ...white];
    for (const item of [...blockWalls, ...blockGround]) {
      expect(road.some(rect => overlaps(rect, footprint(item))), JSON.stringify(item)).toBe(false);
    }
    for (const { id, ...building } of blockBuildings) {
      const { minX, maxX, minZ, maxZ } = footprint(building);
      for (const x of [minX, maxX]) {
        for (const z of [minZ, maxZ]) expect(islandSurface({ x, z }), id).toBe('mainland');
      }
    }
  });

  it('сохраняет свободный старт и оставляет парк под отдельную застройку', () => {
    const park = { minX: -24, maxX: 18, minZ: -7, maxZ: 19 };
    for (const item of [...blockBuildings, ...blockGround]) {
      expect(overlaps(footprint(item), park), item.id).toBe(false);
    }
    expect(movePlayer(islandSpawn, -4, 4, blockWalls)).toMatchObject({ x: 0, z: 0 });
  });

  it('сохраняет стороны улиц и порядок ориентиров по проспекту', () => {
    const byId = new Map(blockBuildings.map(item => [item.id, item]));
    const place = (id: string) => byId.get(id)!;
    const { x: avenue, z: street } = roadNodes['town-cross'];
    expect(place('town-jetts').x).toBeLessThan(avenue);
    expect(place('town-plaza').x).toBeGreaterThan(avenue);
    expect(place('town-jetts').z).toBeLessThan(street);
    expect(place('town-grocery').z).toBeGreaterThan(street);
    expect(place('town-grocery').x).toBeGreaterThan(avenue);
    expect(place('town-bank').x).toBeLessThan(roadNodes['town-bank-junction'].x);
    expect(place('town-police').z).toBeLessThan(roadNodes['town-hospital-junction'].z);
    expect(place('town-hospital').z).toBeGreaterThan(roadNodes['town-hospital-junction'].z);
    expect(place('town-food-mart').z).toBeLessThan(street);
    expect(place('town-greasy-gary').z).toBeGreaterThan(street);
    expect(place('airport-terminal').z).toBeLessThan(roadNodes['town-airport-access'].z);
    expect(place('airport-terminal').z).toBeGreaterThan(roadNodes['arch-airport'].z);
    expect(place('stables').z).toBeGreaterThan(roadNodes['arch-hospital'].z);
    expect(blockPlane.x).toBeLessThan(place('airport-terminal').x);
  });

  it('выводит каждый вход на свободный подход и внутрь временного объёма', () => {
    const ids = [...blockBuildings, ...blockGround, ...blockShelters, blockPlane].map(item => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { id, entrances } of blockBuildings) {
      for (const { at, approach } of entrances) {
        const dx = at.x - approach.x;
        const dz = at.z - approach.z;
        const arrived = movePlayer(approach, dx * 1.5, dz * 1.5, blockWalls);
        expect(arrived.x, id).toBeCloseTo(approach.x + dx * 1.5);
        expect(arrived.z, id).toBeCloseTo(approach.z + dz * 1.5);
      }
    }
  });

  it('оставляет въезды с дорог на парковки и к воротам', () => {
    const carPaths = [
      [{ x: 22.5, y: 1.2, z: 31.5 }, { x: 12, y: 1.2, z: 31.5 }],
      [{ x: 22.5, y: 1.2, z: 69 }, { x: 13, y: 1.2, z: 69 }],
      [{ x: 31.5, y: 1.2, z: -62 }, { x: 45, y: 1.2, z: -62 }],
      [{ x: 81.25, y: 1.2, z: -20 }, { x: 81.25, y: 1.2, z: -34 }],
      [{ x: 86.5, y: 1.2, z: -8.75 }, { x: 86.5, y: 1.2, z: -2.5 }],
      [{ x: 16, y: 1.2, z: -73 }, { x: 16, y: 1.2, z: -88 }],
    ];
    for (const [a, b] of carPaths) expect(segmentFraction(a, b, blockWalls, 1.05), JSON.stringify(a)).toBe(1);
  });

  it('даёт пройти по пирсу через кромку берега', () => {
    const shore = roadNodes['shore-pier'];
    const arrived = walkAndSwim({ ...shore, y: 0, grounded: true, verticalSpeed: 0, swimming: false },
      0, 1, blockWalls, blockSurfaces, 5);
    expect(islandSurface(arrived)).toBe('sea');
    expect(arrived.z).toBeGreaterThan(shore.z + 19);
    expect(arrived.swimming).toBe(false);
    expect(arrived.y).toBeCloseTo(0.14);
  });
});
