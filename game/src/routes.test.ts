import { expect, test } from 'vitest';
import { blockBuildings, blockGround } from './blocks';
import { supportHeight } from './collision';
import { createWorld } from './game';
import { islandPoint, islandSpawn } from './island';
import { isVehicleEntrance } from './publicDoors';
import { roadNodes, roads, type Road } from './roads';
import { localBox } from './structures';
import { canDriveOnIsland, walkAndSwim } from './swim';
import { advanceVehicle } from './vehicleMotion';
import { createVehicles, syncVehicle } from './vehicles';

type Point = { x: number; z: number };
const p = (x: number, z: number) => ({ x, z });
const world = createWorld('island');
const van = createVehicles().find(vehicle => vehicle.id === 'van-west')!;
const cross = roadNodes['town-cross'];
const fireBays = blockBuildings.find(({ id }) => id === 'town-fire')!.entrances
  .filter(({ id }) => isVehicleEntrance(id));

// В расчёт входят все препятствия собранной карты в пределах отрезка с запасом
// на габариты фургона. Дальние кварталы не нужно проверять на каждом подшаге.
function corridor(a: Point, b: Point) {
  const walls = world.walls.filter(({ x, z, width, depth }) => {
    const margin = Math.hypot(width, depth) / 2 + 4;
    return x >= Math.min(a.x, b.x) - margin && x <= Math.max(a.x, b.x) + margin
      && z >= Math.min(a.z, b.z) - margin && z <= Math.max(a.z, b.z) + margin;
  });
  return { walls, surfaces: walls.filter(wall => wall.surface) };
}

function onFoot(start: Point, ...via: Point[]) {
  let walker = { ...start, y: 0, grounded: true, verticalSpeed: 0, swimming: false };
  const back = [start, ...via.slice(0, -1)].reverse();
  for (const target of [...via, ...back]) {
    const { walls, surfaces } = corridor(walker, target);
    const dx = target.x - walker.x, dz = target.z - walker.z;
    const distance = Math.hypot(dx, dz);
    if (!distance) continue;
    const from = walker;
    walker = walkAndSwim(walker, dx / distance, dz / distance, walls, surfaces, distance / 4);
    const leg = `(${from.x}, ${from.z}) → (${target.x}, ${target.z})`;
    expect(walker.x, leg).toBeCloseTo(target.x);
    expect(walker.z, leg).toBeCloseTo(target.z);
    expect(walker.grounded, leg).toBe(true);
    expect(walker.swimming, leg).toBe(false);
  }
}

function driveBothWays(a: Point, b: Point) {
  const { walls, surfaces } = corridor(a, b);
  const floor = ({ x, z }: Point) => supportHeight({ x, z, y: 0 }, surfaces);
  for (const [start, goal] of [[a, b], [b, a]]) {
    const dx = goal.x - start.x, dz = goal.z - start.z;
    Object.assign(van, { x: start.x, z: start.z, yaw: Math.atan2(dx, dz), y: floor(start), speed: 16 });
    syncVehicle(van);
    advanceVehicle(van, 0, 1, Math.hypot(dx, dz) / van.speed, walls, surfaces, world.groundSize, canDriveOnIsland);
    const leg = `(${start.x}, ${start.z}) → (${goal.x}, ${goal.z})`;
    expect(van.x, leg).toBeCloseTo(goal.x);
    expect(van.z, leg).toBeCloseTo(goal.z);
    expect(van.y, leg).toBeCloseTo(floor(goal));
  }
}

function doorway(id: string) {
  return blockBuildings.find(building => building.id === id)!.entrances[0].approach;
}

test('M04-01: от фонтана мимо качелей и бассейна к метро, остановке и четырём переходам', () => {
  // Обходим стеклянную стенку навеса по тротуару, затем заходим в центр входа.
  onFoot(islandSpawn, p(4.4, -4), p(4.4, 8), p(-4.5, 8), p(-10, 8), p(-10, -8.75),
    p(-13.5, -8.75), p(-13.5, -5.95), p(-13.5, -8.75), p(-21, -8.75), p(-21, -6));
  const corner = p(19.75, -8.75);
  onFoot(islandSpawn, p(4, -8.75), corner, p(34.25, -8.75), p(34.25, -3.7), doorway('town-grocery'),
    p(34.25, -3.7), p(34.25, -23.25), p(34.25, -40), doorway('town-plaza'), p(34.25, -40),
    p(34.25, -23.25), p(19.75, -23.25), p(8.5, -23.25), doorway('town-jetts'), p(8.5, -23.25),
    p(19.75, -23.25), corner);
});

test('M04-02: оба тротуара проспекта от перекрёстка до больницы и пожарной части', () => {
  onFoot(cross, p(19.75, -16), p(19.75, 37), doorway('town-police'), p(19.75, 37),
    p(19.75, 68), p(12.3, 68), p(12.3, 77), p(19.75, 77));
  onFoot(cross, p(34.25, -16), ...['town-apartments', 'town-salon', 'town-arcade', 'town-frank',
    'town-hall', 'town-fire'].flatMap(id => {
    const door = doorway(id);
    return [p(34.25, door.z), door, p(34.25, door.z)];
  }));
});

test('M04-03: мотель, банк, ряд Maple Drive, школа, поле и детский центр', () => {
  onFoot(cross, p(27, -23.25), p(-18, -23.25), p(-18, -31), p(-18, -23.25), p(-34.5, -23.25),
    p(-34.5, -1.5), doorway('town-bank'), doorway('town-rockstar'), doorway('town-dentist'),
    doorway('town-starbrooks'), doorway('town-zerizon'), doorway('town-library'), doorway('town-post-office'),
    doorway('town-pet-adoption'), doorway('town-pet-hospital'), p(-35.7, 53.5), doorway('town-brick'),
    p(-53, 58), p(-25, 58), doorway('town-school'), p(-43, 63.7), p(-43, 91), p(-25, 91));
  onFoot(islandSpawn, p(4.4, -4), p(4.4, 20), p(-17, 20), doorway('town-daycare'));
});

test('M04-04: остановка, заправка, магазин и мастерская', () => {
  onFoot(cross, p(27, -22.75), p(88, -22.75), p(87, -31.5), doorway('town-food-mart'));
  onFoot(cross, p(27, -9), p(94, -9), p(94, -4.8));
});

test('M04-05: подходы от Jett’s к терминалу, вышке, ангару и перрону', () => {
  onFoot(cross, p(19.75, -16), p(19.75, -74), p(15.75, -74), doorway('airport-terminal'),
    p(14.3, -78), p(-8.7, -78), doorway('airport-tower'), p(-8.7, -105), p(-26, -105),
    doorway('airport-hangar'), p(-40, -123));
});

test('M04-06: от тротуаров к остановкам, от парковки и больницы через оба перехода', () => {
  // Между больницей и пешеходным мостом обходим надгробия кладбища.
  onFoot(p(19.75, 77), p(19.75, 90), p(17.5, 90), p(12, 90), p(12, 94.2), p(4, 94.2), p(4, 97), p(50, 97));
  onFoot(p(19.75, -74), p(19.75, -104.75), p(17.5, -104.75));
  onFoot(p(50, -62), p(50, -108), p(4, -108));
});

test.each([
  ['M04-02 полиция', 27, 31.5, 12, 31.5], ['M04-02 скорая', 27, 69, 15, 69],
  ...fireBays.map(({ id, at }) => [`M04-02 ${id}`, 27, at.z, 41.25, at.z] as const),
  ['M04-03 мотель', -23.5, -16, -23.5, -28.5],
  ['M04-04 колонки', 81.25, -16, 81.25, -31.5], ['M04-04 мастерская', 86.5, -16, 86.5, -1],
  ['M04-05 ТЦ', 27, -62, 45, -62], ['M04-05 терминал', 16, -74, 16, -91.5],
  ['M04-07 площадки', -98, -80, -120, -80], ['M04-09 конюшни', 27, 116, 48, 116],
] as const)('%s: въезд и выезд фургона', (_, x, z, endX, endZ) => {
  driveBothWays(p(x, z), p(endX, endZ));
});

function touches(point: Point, road: Road) {
  return road.points.slice(1).some((b, i) => {
    const a = road.points[i];
    return (point.x - a.x) * (point.x - b.x) <= 0 && (point.z - a.z) * (point.z - b.z) <= 0;
  });
}

test('M04-06–14: все дороги и подъезды связаны по осевым линиям с перекрёстком у фонтана', () => {
  const reached = new Set(roads.filter(road => touches(cross, road)));
  for (const road of reached) {
    for (const other of roads) {
      if (other.points.some(point => touches(point, road)) || road.points.some(point => touches(point, other))) {
        reached.add(other);
      }
    }
  }
  expect(roads.filter(road => !reached.has(road)).map(road => road.id)).toEqual([]);
});

// Дуги поворотов между смежными отрезками проверяются в junctions.test.ts.
test.each(roads.filter(road => !road.id.startsWith('driveway-')))('M04-02–10: $id в обе стороны', ({ points }) => {
  for (let i = 1; i < points.length; i++) driveBothWays(points[i - 1], points[i]);
});

test('M04-07–10: площадки, выходы к берегам, озеру, горе, пляжу и лесу', () => {
  for (const court of blockGround.filter(area => area.style === 'court')) {
    onFoot(p(-98, -80), p(-120, -80), court);
  }
  onFoot(p(-75, -224), p(-75, -266));
  onFoot(p(-98, 27), p(-128, 27), p(-128, 16), p(-180, 16));
  onFoot(roadNodes['rise-edge-end'], p(-184, 150), p(-143, 150));
  onFoot(p(-184, 236), p(-184, 260));
  onFoot(p(169, 193), p(169, 271));
  onFoot(p(187, -239), p(187, -180), p(127, -180), p(127, -219));
  onFoot(p(187, -239), p(196, -239), p(196, -261));
});

test('M04-09: у пирса хватает суши для разворота фургона и возврата на дорогу', () => {
  const { x, z } = roadNodes['shore-pier'];
  const radius = 8;
  Object.assign(van, { x, z: z - radius, y: 0, yaw: 0, speed: 3 });
  syncVehicle(van);
  // Петля по свободному берегу, затем встречная четверть круга на ось pier-road.
  const steering = Math.atan(van.model.wheelbase / radius) * 1.3 / 0.55;
  for (const angle of [1.5 * Math.PI, -Math.PI / 2]) {
    advanceVehicle(van, Math.sign(angle) * steering, 1e-8, Math.abs(angle) * radius / 3,
      world.walls, world.surfaces, world.groundSize, canDriveOnIsland);
  }
  expect(van.x).toBeCloseTo(x);
  expect(van.z).toBeCloseTo(z - 3 * radius);
  expect(van.yaw).toBeCloseTo(Math.PI);
});

test.each([
  ['M04-11', ['plot-01', 'plot-02', 'plot-03', 'plot-04', 'plot-05', 'plot-06', 'plot-07', 'plot-08']],
  ['M04-12', ['lake-plot', 'plot-20']],
  ['M04-13', ['plot-09', 'woods-plot', 'plot-10', 'plot-11', 'plot-12']],
  ['M04-14', ['plot-13', 'plot-14', 'plot-15', 'plot-16', 'plot-17', 'plot-18', 'plot-19']],
] as const)('%s: съезды, проход к дверям и гаражам', (_, ids) => {
  for (const id of ids) {
    const [join, end] = roads.find(road => road.id === `driveway-${id}`)!.points;
    const home = world.map.objects.find(object => object.id === id)!;
    const box = localBox(home);
    // Нос фургона доходит до конца покрытия, дальше к двери идут пешком.
    driveBothWays(join, box(0, 0, -6 - van.model.depth / 2, 0, 0, 0));
    onFoot(join, end);
    if (home.type === 'house' && home.layout === 'garage') {
      const x = home.width / 2 + 2.8;
      onFoot(end, box(x, 0, -6, 0, 0, 0), box(x, 0, 0, 0, 0, 0));
      driveBothWays(box(x, 0, -9, 0, 0, 0), box(x, 0, 0, 0, 0, 0));
    }
  }
});

test('M04-15: от кольца до конца настила и обратно, перед переправой из swim.test.ts', () => {
  onFoot(roadNodes['ring-pier-junction'], roadNodes['shore-pier'], islandPoint(559, 310));
});
