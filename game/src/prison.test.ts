import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { blockBuildings, blockGround } from './blocks';
import { segmentFraction, walk } from './collision';
import { toggleDoor, updateDoor, type Door } from './doors';
import { findInteraction } from './interaction';
import { islandSurface } from './island';
import { junctionWalls } from './junctions';
import type { Pose } from './map';
import {
  createPrisonDoors, prisonApproach, prisonBox, prisonCellEntries, prisonFloor, prisonSeats, prisonWalls, prisonYard,
} from './prison';
import { buildPrison } from './prisonView';
import { endRest, startRest, type RestPlace } from './rest';
import { plots, roadSurfaces, type RoadRect } from './roads';
import type { WallBox } from './structures';
import { terrainSlopes } from './terrain';

function footprint({ x, z, width, depth, yaw }: WallBox): RoadRect {
  const sin = Math.abs(Math.sin(yaw));
  const cos = Math.abs(Math.cos(yaw));
  const spanX = (cos * width + sin * depth) / 2;
  const spanZ = (sin * width + cos * depth) / 2;
  return { minX: x - spanX, maxX: x + spanX, minZ: z - spanZ, maxZ: z + spanZ };
}

function overlaps(a: RoadRect, b: RoadRect) {
  const margin = 0.001;
  return a.minX < b.maxX - margin && a.maxX > b.minX + margin
    && a.minZ < b.maxZ - margin && a.maxZ > b.minZ + margin;
}

test('корпус и двор тюрьмы стоят на суше вне дорог, сооружений и соседних участков', () => {
  const { asphalt, sidewalks, yellow, white } = roadSurfaces();
  const otherBuildings = [...blockBuildings, ...blockGround, ...terrainSlopes, ...junctionWalls].map(footprint);
  const nearbyPlots = plots.map(({ x, z }) => ({ minX: x - 13, maxX: x + 13, minZ: z - 13, maxZ: z + 13 }));
  const objects = [...asphalt, ...sidewalks, ...yellow, ...white, ...otherBuildings, ...nearbyPlots];
  for (const area of [prisonFloor, prisonYard, prisonApproach, ...prisonWalls]) {
    const rect = footprint(area);
    for (const x of [rect.minX, rect.maxX]) for (const z of [rect.minZ, rect.maxZ]) {
      expect(islandSurface({ x, z })).toBe('mainland');
    }
    expect(objects.filter(object => overlaps(rect, object))).toEqual([]);
  }
  expect(sidewalks.some(rect => Math.abs(rect.maxX - footprint(prisonApproach).minX) < 0.001
    && rect.minZ <= prisonApproach.z && rect.maxZ >= prisonApproach.z)).toBe(true);
});

test('с тротуара можно открыть тюрьму, войти в каждую комнату и выйти через двор', () => {
  const [main, yard] = createPrisonDoors();
  const walls = [...junctionWalls, ...prisonWalls, main.collider, yard.collider];
  const surfaces = walls.filter(wall => wall.surface);
  const player: Pose = prisonBox(0, 0, -25.8, 0, 0, 0);

  function go(x: number, z: number, onPaving = true) {
    const target = prisonBox(x, onPaving ? 0.04 : 0, z, 0, 0, 0);
    const dx = target.x - player.x;
    const dz = target.z - player.z;
    const moved = walk(player, dx, dz, walls, surfaces, Math.hypot(dx, dz) / 3.5);
    const label = `x=${x}, z=${z}`;
    expect(moved.x, label).toBeCloseTo(target.x);
    expect(moved.z, label).toBeCloseTo(target.z);
    expect(moved.y, label).toBeCloseTo(target.y);
    expect(moved.grounded, label).toBe(true);
    Object.assign(player, moved);
  }

  function face(target: { x: number; z: number }) {
    player.yaw = Math.atan2(target.x - player.x, target.z - player.z);
  }

  function open(door: Door) {
    face(door);
    expect(findInteraction(player, [main, yard, ...prisonSeats], walls), door.id).toBe(door);
    const beyond = { ...door, x: door.x * 2 - player.x };
    const camera = { ...player, y: 1.45 };
    expect(segmentFraction(camera, { ...beyond, y: 1.45 }, walls, 0.2)).toBeLessThan(1);
    expect(toggleDoor(door, player)).toBe(true);
    updateDoor(door, player, 0.5);
    expect(door.progress, door.id).toBe(1);
    expect(segmentFraction(camera, { ...beyond, y: 1.45 }, walls, 0.2)).toBe(1);
  }

  function use(seat: RestPlace) {
    face(seat);
    expect(findInteraction(player, [main, yard, ...prisonSeats], walls), seat.id).toBe(seat);
    startRest(player, seat);
    expect(player.x).toBe(seat.x);
    expect(player.z).toBe(seat.z);
    expect(endRest(player, seat, walls), seat.id).toBe(true);
  }

  go(0, -12.95);
  open(main);
  go(0, -6.4);
  for (const [i, x] of [5.6, 7.15, 8.7].entries()) {
    go(x, -6.42);
    use(prisonSeats.find(seat => seat.id.endsWith(`visitors-chair-${i + 1}`))!);
    go(x, -6.4);
  }
  go(0, -6.4);
  go(0, -2);
  go(-6.6, -2);
  go(-6.6, -3.48);
  go(-7.85, -3.48);
  use(prisonSeats.find(seat => seat.id.endsWith('office-chair'))!);
  go(-6.6, -3.48);
  go(-6.6, -2);
  go(0, -2);

  for (const [i, z] of prisonCellEntries.entries()) {
    go(0, z);
    go(8.5, z);
    use(prisonSeats.find(seat => seat.id.endsWith(`cells-bed-${i + 1}`))!);
    go(8.5, z - 0.61);
    go(8.5, z);
    go(0, z);
  }

  go(0, 5.3);
  go(-4, 5.3);
  for (const seat of prisonSeats.filter(place => place.id.includes('-canteen-'))) {
    const x = prisonFloor.z - seat.z;
    const z = seat.x - prisonFloor.x;
    go(-4, z - 1.5);
    go(x, z - 1.5);
    use(seat);
    const standSide = Math.sign(player.x - seat.x);
    go(x, z + standSide * 1.5);
    go(-4, z + standSide * 1.5);
  }
  go(-4, 5.3);
  go(0, 5.3);

  go(0, 9.05);
  open(yard);
  go(0, 16.8);
  for (const [i, x] of [-6.2, 6.2].entries()) {
    for (const [j, z] of [18.66, 21.94].entries()) {
      go(x - Math.sign(x) * 2.27, 16.8);
      go(x - Math.sign(x) * 2.27, z);
      use(prisonSeats.find(seat => seat.id.endsWith(`yard-bench-${i + 1}-${j + 1}`))!);
      go(prisonFloor.z - player.z, 16.8);
      go(0, 16.8);
    }
  }
  go(0, -6.4);
  go(0, -12.95);
  go(0, -25.8, false);

  go(0, -26.4, false);
  go(-19.5, -26.4, false);
  go(-19.5, -9, false);
  go(-15.08, -9, false);
  go(-15.08, 16.8);
  go(0, 16.8);
});

test('статичная модель тюрьмы объединяет корпус, мебель и ограду в одну сетку', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    buildPrison(scene);
    expect(scene.meshes.map(mesh => mesh.name)).toEqual(['outer-prison', 'outer-prison-glass']);
    expect(scene.meshes.every(mesh => mesh.isWorldMatrixFrozen && !mesh.isPickable)).toBe(true);
    const main = scene.getMeshByName('outer-prison')!;
    expect(main.getTotalVertices()).toBeLessThan(14_000);
  } finally {
    engine.dispose();
  }
});
