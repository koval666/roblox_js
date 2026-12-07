import { expect, test } from 'vitest';
import { blockBuildings } from './blocks';
import { walkingObstacles } from './carSteps';
import { supportHeight } from './collision';
import { createWorld, currentTarget, step, type World } from './game';
import { islandSpawn } from './island';
import { prisonBox } from './prison';
import { isVehicleEntrance } from './publicDoors';
import { roadNodes } from './roads';
import { localBox, type WallBox } from './structures';
import { walkAndSwim, walkSpeed } from './swim';

type Point = { x: number; z: number };
const p = (x: number, z: number) => ({ x, z });
const n = roadNodes;
const byFountain = p(4, -8.75);
const parkCorner = p(19.75, -8.75);
const avenueCorner = p(34.25, -8.75);
const mapleCorner = p(-34.5, -23.25);
const northSidewalk = p(34.25, n['arch-hospital'].z);
const fromRise = [n['ring-rise-junction'], p(-42, -16)];
const viaPark = [...fromRise, n['town-bank-junction'], p(4, -16), byFountain, parkCorner];
const fromHospital = [n['ring-hospital-junction'], n['arch-hospital']];
const fromTunnel = [n['ring-tunnel-junction'], n['tunnel-brookhaven-street']];

const routes: readonly {
  id: string;
  path: readonly Point[];
  align?: 'x' | 'z';
}[] = [
  { id: 'town-police', path: [...viaPark, p(19.75, 37)], align: 'z' },
  { id: 'town-daycare', path: [...fromRise, p(4, -16), byFountain, islandSpawn, p(4.4, -4), p(4.4, 20), p(-17, 20)], align: 'x' },
  { id: 'town-grocery', path: [...viaPark, avenueCorner], align: 'z' },
  { id: 'town-plaza', path: [...viaPark, avenueCorner], align: 'z' },
  { id: 'town-jetts', path: [...viaPark, p(19.75, -23.25), p(8.5, -23.25)], align: 'x' },
  ...['town-apartments', 'town-salon', 'town-arcade', 'town-frank'].map(id => ({
    id, path: [...viaPark, avenueCorner], align: 'z' as const,
  })),
  ...['town-bank', 'town-rockstar', 'town-dentist', 'town-starbrooks', 'town-zerizon', 'town-library',
    'town-post-office', 'town-pet-adoption', 'town-pet-hospital'].map(id => ({
    id, path: [...fromRise, p(-34.5, -16), mapleCorner], align: 'z' as const,
  })),
  { id: 'town-brick', path: [...fromRise, p(-34.5, -16), mapleCorner,
    p(-34.5, 53.5), p(-35.7, 53.5)] },
  { id: 'town-hospital', path: [...fromHospital, p(19.75, 109), p(19.75, 69)], align: 'z' },
  { id: 'town-hall', path: [...fromHospital, northSidewalk], align: 'z' },
  { id: 'town-fire', path: [...fromHospital, northSidewalk], align: 'z' },
  { id: 'town-school', path: [...fromHospital, p(19.75, 109), p(19.75, 58), p(-25, 58)], align: 'x' },
  { id: 'town-motel', path: [...fromRise, p(-34.5, -16), mapleCorner, p(-18, -23.25), p(-18, -30)], align: 'x' },
  { id: 'town-food-mart', path: [...fromTunnel, p(98, -25.5), p(87, -25.5), p(87, -31.5)] },
  { id: 'town-greasy-gary', path: [...fromTunnel, p(98, -9), p(98, -7.8)], align: 'x' },
];

function walkTo(world: World, points: readonly Point[]) {
  const { player } = world;
  for (const point of points) {
    const dx = point.x - player.x;
    const dz = point.z - player.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-6) continue;

    function near({ x, z, width, depth }: WallBox) {
      const margin = Math.hypot(width, depth) / 2 + 1;
      return x >= Math.min(player.x, point.x) - margin && x <= Math.max(player.x, point.x) + margin
        && z >= Math.min(player.z, point.z) - margin && z <= Math.max(player.z, point.z) + margin;
    }

    const { walls, surfaces } = walkingObstacles(world, distance);
    const next = walkAndSwim(player, dx / distance, dz / distance, walls.filter(near), surfaces.filter(near),
      distance / walkSpeed);
    const leg = `(${player.x.toFixed(2)}, ${player.z.toFixed(2)}) → (${point.x}, ${point.z})`;
    expect(next.x, leg).toBeCloseTo(point.x);
    expect(next.z, leg).toBeCloseTo(point.z);
    expect(next, leg).toMatchObject({ grounded: true, swimming: false });
    Object.assign(player, next);
  }
}

test('B07: у каждого здания центра есть маршрут к уличным дверям', () => {
  const buildings = blockBuildings.filter(building => building.id.startsWith('town-'));
  expect(routes.map(({ id }) => id).sort()).toEqual(buildings.map(({ id }) => id).sort());
  const world = createWorld('island');
  for (const building of buildings) {
    expect(building.entrances.length, building.id).toBeGreaterThan(0);
    const interior = world.publicFurnished.find(group => group.building.id === building.id);
    expect(interior?.rooms.length, building.id).toBeGreaterThan(0);
  }
});

test('B07: от кольца у аэропорта к главному входу тюрьмы и обратно', () => {
  const world = createWorld('island');
  const start = n['ring-airport-junction'];
  Object.assign(world.player, start);
  const path = [start, p(start.x, -124), prisonBox(0, 0, -25.8, 0, 0, 0), prisonBox(0, 0, -12.95, 0, 0, 0)];
  walkTo(world, path);
  world.yaw = Math.PI / 2;
  expect(currentTarget(world)?.id).toBe('outer-prison-main');
  step(world, { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 }, 0.5);
  walkTo(world, [prisonBox(0, 0, -6.4, 0, 0, 0), ...path.reverse()]);
});

test.each(routes)('B07 $id: от кольцевой дороги через двери и обратно по тому же маршруту', ({ id, path, align }) => {
  const building = blockBuildings.find(item => item.id === id)!;
  for (const entry of building.entrances) {
    const world = createWorld('island');
    const [start] = path;
    const y = supportHeight({ ...start, y: 0 }, world.surfaces);
    Object.assign(world.player, { ...start, y });
    const last = path.at(-1)!;
    const connector = align ? [{ ...last, [align]: entry.approach[align] }] : [];
    const approach = [...path, ...connector, entry.approach];
    walkTo(world, approach);

    if (!isVehicleEntrance(entry.id)) {
      const door = world.doors.find(item => item.id === entry.id)!;
      world.yaw = entry.approach.yaw;
      expect(currentTarget(world), entry.id).toBe(door);
      step(world, { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 }, 0.5);
      expect(door.progress, entry.id).toBe(1);
    }

    const inside = localBox(entry.at)(0, 0, 1.1, 0, 0, 0);
    walkTo(world, [inside, ...approach.reverse()]);
  }
});
