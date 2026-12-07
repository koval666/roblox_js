import { expect, test } from 'vitest';
import { blockBuildings, blockGround } from './blocks';
import { walkingObstacles } from './carSteps';
import { enterCar } from './driving';
import { createWorld, currentTarget, step, type World } from './game';
import { islandPoint } from './island';
import type { Pose } from './map';
import { plots, roadNodes, roads } from './roads';
import { homeTerrace, localBox, type WallBox } from './structures';
import { canDriveOnIsland, walkAndSwim, walkSpeed } from './swim';
import { syncVehicle } from './vehicles';

type Point = { x: number; z: number };
type RoutePoint = Point & { floorY?: number };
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

function walkTo(world: World, ...points: RoutePoint[]) {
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
    if (point.floorY !== undefined) expect(next.y, goal).toBeCloseTo(point.floorY);
    Object.assign(player, next);
  }
}

function useTarget(world: World, target: NonNullable<ReturnType<typeof currentTarget>>) {
  face(world, target);
  expect(currentTarget(world)?.id, `действие ${target.id}`).toBe(target.id);
  step(world, use, 0.5);
}

function open(world: World, id: string) {
  const door = world.doors.find(item => item.id === id)!;
  useTarget(world, door);
  expect(door.progress).toBe(1);
}

function visitHome(world: World, id: string) {
  const { house, places, tables, cabinets } = world.furnished.find(home => home.house.id === id)!;
  const [chair, bed] = places;
  const [{ items }] = tables;
  const [cabinet] = cabinets;
  const light = world.switches.find(item => item.id === `${id}-switch`)!;
  const box = localBox(house);
  const point = (x: number, z: number, floorY = 0.01): RoutePoint => ({ ...box(x, floorY, z, 0, 0, 0), floorY });
  const hall = point(0, 0);
  const entranceZ = -house.depth / 2 + 1.4;
  const entrance = point(0, entranceZ);
  walkTo(world, entrance, point(0.8, entranceZ));
  useTarget(world, light);
  expect(light.on).toBe(true);
  useTarget(world, light);
  expect(light.on).toBe(false);

  const double = house.layout === 'double';
  const aisle = double ? -3.32 : 3.07;
  const tableZ = double ? -2.35 : 1.5;
  walkTo(world, hall, point(aisle, 0));
  for (const [index, item] of items.entries()) {
    walkTo(world, point(aisle, tableZ + (index ? 0.48 : -0.48)));
    useTarget(world, item);
    expect(world.player.held).toBe(item);
    useTarget(world, item);
    expect(world.player.held).toBeUndefined();
  }
  const cabinetZ = double ? 2.25 : -1.78;
  walkTo(world, point(aisle, 0), point(aisle, cabinetZ));
  for (const target of cabinet.targets) {
    const x = (target.x - house.x) * Math.cos(house.yaw) - (target.z - house.z) * Math.sin(house.yaw);
    walkTo(world, point(x, cabinetZ));
    useTarget(world, target);
    expect(target).toMatchObject({ isOpen: true, progress: 1 });
  }
  walkTo(world, point(aisle, cabinetZ), point(aisle, 0), hall);

  function rest(target: typeof chair) {
    useTarget(world, target);
    expect(world.player.rest).toBe(target);
    useTarget(world, target);
    expect(world.player.rest).toBeUndefined();
  }

  if (double) {
    const upper = house.height / 2;
    const stairs = [point(0, -3.5), point(4.7, -3.5), point(4.7, 3.5, upper), point(0, 3.5, upper)];
    const terrace = homeTerrace(house)!;
    const chairHall = point(0, terrace.opening.z, upper);
    const chairSide = point(-4.04, terrace.opening.z, upper);
    const deck = point(terrace.opening.x - 1.35, terrace.opening.z, upper);
    const bedHall = point(0, 2.7, upper);
    walkTo(world, ...stairs, chairHall, chairSide);
    rest(chair);
    walkTo(world, chairSide, deck, chairSide, chairHall, bedHall, point(-3.38, 2.7, upper));
    rest(bed);
    walkTo(world, bedHall, ...stairs.reverse());
  } else {
    walkTo(world, point(-3.34, 0), point(-3.34, -1.58));
    rest(chair);
    walkTo(world, point(-3.34, 0), point(-2.61, 0), point(-2.61, 2.24));
    rest(bed);
    walkTo(world, point(-2.58, 0), hall);
  }
  walkTo(world, entrance);
}

function placeCar(world: World, id: string, centre: Pose) {
  const car = world.vehicles.find(item => item.id === id)!;
  Object.assign(car, { x: centre.x, z: centre.z, y: centre.y, yaw: centre.yaw });
  syncVehicle(car, world.surfaces);
  expect(canDriveOnIsland(car.collider)).toBe(true);
  enterCar(world, car);
  return car;
}

function leaveCar(world: World) {
  step(world, use, 1 / 60);
  expect(world.driving).toBeUndefined();
  expect(world.player.swimming).toBe(false);
}

function leaveParkedCar(world: World, id: string, centre: Pose) {
  const car = placeCar(world, id, centre);
  leaveCar(world);
  return car;
}

test('M04-11–14 охватывают все жилые участки основной суши', () => {
  expect(routes.map(([id]) => id).sort()).toEqual(plots.map(({ id }) => id).sort());
});

const visits = routes.map(([id, start, ...waypoints]) => ({ id, start, waypoints }));

test.each(visits)('B07 $id — с кольца к действиям в доме и обратно, выход из машины на подъезде', ({ id, start, waypoints }) => {
  const world = createWorld('island');
  const plot = plots.find(item => item.id === id)!;
  const [join, approach] = roads.find(item => item.id === `driveway-${id}`)!.points;
  const home = localBox({ ...plot, y: 0 });
  Object.assign(world.player, start);
  walkTo(world, ...waypoints, join, approach);
  open(world, id);
  visitHome(world, id);
  walkTo(world, approach, join, ...[...waypoints].reverse(), start);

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

test.each(['plot-02', 'plot-05', 'plot-09', 'plot-11', 'plot-14', 'plot-16', 'woods-plot'])(
  'B07 %s — от парковки в гараже через жилой вход и обратно за руль', id => {
    const world = createWorld('island');
    const { house } = world.furnished.find(home => home.house.id === id)!;
    expect(house.layout).toBe('garage');
    const box = localBox(house);
    const garageX = house.width / 2 + 2.8;
    const start = box(garageX, 0, -9, 0, 0, 0);
    const bay = box(garageX, 0, 0, 0, 0, 0);
    const car = placeCar(world, 'van-west', start);
    step(world, { ...idle, moveZ: 1 }, 1.4);
    step(world, { ...idle, handbrake: true }, 0.75);
    expect(car.speed).toBe(0);
    expect(Math.hypot(car.x - bay.x, car.z - bay.z)).toBeLessThan(0.3);
    leaveCar(world);
    const exit = { x: world.player.x, z: world.player.z };
    const front = { x: exit.x - Math.sin(house.yaw) * 6, z: exit.z - Math.cos(house.yaw) * 6 };
    const approach = box(0, 0, -6, 0, 0, 0);
    walkTo(world, front, approach);
    open(world, id);
    walkTo(world, house, approach, front, exit);
    useTarget(world, car);
    expect(world.driving).toBe(car);
    step(world, { ...idle, moveZ: -1 }, 1.8);
    step(world, { ...idle, handbrake: true }, 0.6);
    expect(car.speed).toBe(0);
    expect(Math.hypot(car.x - start.x, car.z - start.z)).toBeLessThan(0.5);
  },
);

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
