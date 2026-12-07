import { expect, test } from 'vitest';
import { blockBuildings, blockGround } from './blocks';
import { walkingObstacles } from './carSteps';
import { enterCar } from './driving';
import { createWorld, currentTarget, step, type World } from './game';
import { islandPoint } from './island';
import type { Pose } from './map';
import { plots, roadNodes, roads } from './roads';
import { localBox, type WallBox } from './structures';
import { canDriveOnIsland, walkAndSwim, walkSpeed } from './swim';
import { syncVehicle } from './vehicles';

type Point = { x: number; z: number };
const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const use = { ...idle, interactions: 1 };
const n = roadNodes;
const p = islandPoint;
const upper = [n['ring-rise-junction'], p(274, 84)];
const west = [n['ring-rise-junction'], n['ring-rise-airport-corner'], p(127, 196)];
const coast = [...west, p(66, 196)];
const lower = [n['ring-tunnel-junction'], n['ring-tunnel-airport-corner']];
const pier = [n['ring-pier-junction'], p(483, 310)];
const routes: readonly (readonly [string, ...Point[]])[] = [
  ['plot-01', ...upper],
  ['plot-02', ...upper],
  ['plot-03', ...upper],
  ['plot-04', n['ring-rise-junction'], p(274, 28)],
  ['plot-05', ...coast],
  ['plot-06', ...west],
  ['plot-07', ...coast],
  ['plot-08', ...west],
  ['lake-plot', n['ring-rise-seam']],
  ['plot-20', n['ring-rise-junction'], n['rise-edge-junction'], p(438, 19), n['rise-edge-end'], p(526, 59)],
  ['plot-09', ...lower],
  ['woods-plot', ...lower],
  ['plot-10', ...lower],
  ['plot-11', n['ring-tunnel-junction']],
  ['plot-12', n['ring-tunnel-junction']],
  ['plot-13', n['ring-tunnel-junction']],
  ['plot-14', n['ring-tunnel-seam']],
  ['plot-15', n['ring-pier-junction']],
  ['plot-16', ...pier],
  ['plot-17', ...pier],
  ['plot-18', n['ring-pier-junction']],
  ['plot-19', ...pier, p(483, 441)],
];

function face(world: World, point: Point) {
  const dx = point.x - world.player.x;
  const dz = point.z - world.player.z;
  world.yaw = Math.atan2(dx, dz);
}

function walkTo(world: World, ...points: Point[]) {
  const { player } = world;
  for (const point of points) {
    const dx = point.x - player.x;
    const dz = point.z - player.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-6) continue;
    // Дальние стены не участвуют в расчёте каждого подшага на длинном перегоне.
    function near({ x, z, width, depth }: WallBox) {
      const margin = Math.hypot(width, depth) / 2 + 1;
      return x >= Math.min(player.x, point.x) - margin && x <= Math.max(player.x, point.x) + margin
        && z >= Math.min(player.z, point.z) - margin && z <= Math.max(player.z, point.z) + margin;
    }
    const obstacles = walkingObstacles(world, distance);
    const next = walkAndSwim(player, dx / distance, dz / distance, obstacles.walls.filter(near),
      obstacles.surfaces.filter(near), distance / walkSpeed);
    const goal = `(${point.x}, ${point.z})`;
    expect(next, goal).toMatchObject({ grounded: true, swimming: false });
    expect(next.x, goal).toBeCloseTo(point.x);
    expect(next.z, goal).toBeCloseTo(point.z);
    Object.assign(player, next);
  }
}

function open(world: World, id: string) {
  const door = world.doors.find(item => item.id === id)!;
  face(world, door);
  expect(currentTarget(world)).toBe(door);
  step(world, use, 0.5);
  expect(door.progress).toBe(1);
}

function leaveParkedCar(world: World, id: string, centre: Pose) {
  const car = world.vehicles.find(item => item.id === id)!;
  Object.assign(car, { x: centre.x, z: centre.z, y: centre.y, yaw: centre.yaw });
  syncVehicle(car, world.surfaces);
  expect(canDriveOnIsland(car.collider)).toBe(true);
  enterCar(world, car);
  step(world, use, 1 / 60);
  expect(world.driving).toBeUndefined();
  expect(world.player.swimming).toBe(false);
  return car;
}

test('M04-11–14 охватывают все жилые участки основной суши', () => {
  expect(routes.map(([id]) => id).sort()).toEqual(plots.map(({ id }) => id).sort());
});

const visits = routes.map(([id, start, ...waypoints]) => ({ id, start, waypoints }));

test.each(visits)('B07 $id — с кольца через дверь и обратно, выход из машины на подъезде', ({ id, start, waypoints }) => {
  const world = createWorld('island');
  const plot = plots.find(item => item.id === id)!;
  const [join, approach] = roads.find(item => item.id === `driveway-${id}`)!.points;
  const home = localBox({ ...plot, y: 0 });
  Object.assign(world.player, start);
  walkTo(world, ...waypoints, join, approach);
  open(world, id);
  walkTo(world, plot, approach, join, ...[...waypoints].reverse(), start);

  // На самом коротком подъезде между примыканием и площадкой перед дверью
  // помещается компактная машина. Для остальных проверяем самый длинный кузов.
  const length = Math.hypot(approach.x - join.x, approach.z - join.z);
  const carId = id === 'plot-08' ? 'compact-west' : 'van-west';
  const { depth } = world.vehicles.find(car => car.id === carId)!.model;
  const bumperClearance = 0.65;
  expect(length).toBeGreaterThan(depth + bumperClearance);
  const car = leaveParkedCar(world, carId, home(0, 0, -6 - depth / 2 - bumperClearance, 0, 0, 0));
  const side = Math.sign((world.player.x - car.x) * Math.cos(car.yaw) - (world.player.z - car.z) * Math.sin(car.yaw));
  const clearance = side * (car.model.width / 2 + 0.6);
  const nearDoor = home(clearance, 0, -6, 0, 0, 0);
  const exit = { x: world.player.x, z: world.player.z };
  walkTo(world, nearDoor, approach, plot, approach, nearDoor, exit);
  face(world, car);
  expect(currentTarget(world)).toBe(car);
  step(world, use, 1 / 60);
  expect(world.driving).toBe(car);
});

test('B07 конюшни — с кольца через дверь и обратно, подход от стоящего фургона', () => {
  const world = createWorld('island');
  const building = blockBuildings.find(item => item.id === 'stables')!;
  const [doorway] = building.entrances;
  const junction = n['ring-hospital-junction'];
  const turn = { x: junction.x, z: doorway.approach.z };
  const inside = localBox(doorway.at)(0, 0, 1.1, 0, 0, 0);
  const stop = blockGround.find(area => area.id === 'stables-access')!;
  Object.assign(world.player, junction);
  walkTo(world, turn, doorway.approach);
  open(world, doorway.id);
  walkTo(world, inside, doorway.approach, turn, junction);

  const car = leaveParkedCar(world, 'van-west', { ...stop, yaw: building.yaw });
  const exit = { x: world.player.x, z: world.player.z };
  const side = { x: car.x + car.model.depth / 2 + 0.7, z: exit.z };
  walkTo(world, side, doorway.approach, inside, doorway.approach, side, exit);
  face(world, car);
  expect(currentTarget(world)).toBe(car);
  step(world, use, 1 / 60);
  expect(world.driving).toBe(car);
});
