import { Ray } from '@babylonjs/core/Culling/ray';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { segmentFraction, supportHeight, walk } from './collision';
import { junctionWalls, overpasses, portal, rises } from './junctions';
import { buildJunctions } from './junctionsView';
import { roadNodes, roads } from './roads';
import { localBox } from './structures';
import { advanceVehicle } from './vehicleMotion';
import { createVehicles, syncVehicle } from './vehicles';

const surfaces = junctionWalls.filter(wall => wall.surface);
const groundSize = 1000;

function vehicle(x: number, z: number, yaw: number) {
  const van = createVehicles().find(car => car.id === 'van-west')!;
  Object.assign(van, { x, y: 0, z, yaw, speed: 16 });
  syncVehicle(van);
  return van;
}

function straight(x: number, z: number, yaw: number, distance: number) {
  const car = vehicle(x, z, yaw);
  advanceVehicle(car, 0, 1, distance / car.speed, junctionWalls, surfaces, groundSize);
  expect(car.x).toBeCloseTo(x + distance * Math.sin(yaw));
  expect(car.z).toBeCloseTo(z + distance * Math.cos(yaw));
  expect(car.y).toBeCloseTo(0);
}

test('оба перехода доступны пешком сверху, проспект под ними и под арками свободен', () => {
  for (const { x, z } of overpasses) {
    for (const side of [-1, 1]) {
      const onTop = walk({ x: x - side * 23, z, y: 0 }, side * 23, 0, junctionWalls, surfaces, 6);
      expect(onTop.x).toBeCloseTo(x);
      expect(onTop.y).toBeCloseTo(4.5);
      const end = walk(onTop, side * 23, 0, junctionWalls, surfaces, 6);
      expect(end.x).toBeCloseTo(x + side * 23);
      expect(end.y).toBeCloseTo(0);
      const below = walk({ x: x + 7.25, z: z - side * 18, y: 0 }, 0, side * 36, junctionWalls, surfaces, 9);
      expect(below.z).toBeCloseTo(z + side * 18);
      expect(below.y).toBe(0);
      for (const offset of [-4.5, -1.5, 1.5, 4.5]) straight(x + offset, z - side * 18, side > 0 ? 0 : Math.PI, 36);
    }
  }
});

test('тоннель проезжается в обе стороны, по склонам можно пройти над ним', () => {
  const { x, z } = portal;
  for (const side of [-1, 1]) {
    const start = x + 15.5 - side * 19;
    for (const offset of [-4.5, -1.5, 1.5, 4.5]) straight(start, z + offset, side * Math.PI / 2, 38);
    const below = walk({ x: start, z: z + side * 7.25, y: 0 }, side * 38, 0, junctionWalls, surfaces, 10);
    expect(below.x).toBeCloseTo(start + side * 38);
    expect(below.y).toBe(0);
    const above = walk({ x: x + 15.5, z: z - side * 26, y: 0 }, 0, side * 26, junctionWalls, surfaces, 7);
    expect(above.z).toBeCloseTo(z);
    expect(above.y).toBeCloseTo(5);
    const end = walk(above, 0, side * 26, junctionWalls, surfaces, 7);
    expect(end.z).toBeCloseTo(z + side * 26);
    expect(end.y).toBeCloseTo(0);
  }
});

test('за банком и у мастерской машина и пешеход пересекают вершину без ступени', () => {
  for (const ramp of rises) {
    const box = localBox(ramp);
    const foot = box(0, 0, -ramp.depth / 2 - 1, 0, 0, 0);
    const car = vehicle(foot.x, foot.z, ramp.yaw);
    advanceVehicle(car, 0, 1, (ramp.depth + 1) / 16, junctionWalls, surfaces, groundSize);
    expect(car.y).toBeCloseTo(ramp.height);
    advanceVehicle(car, 0, 1, 1.5, junctionWalls, surfaces, groundSize);
    expect(car.speed).toBe(16);
    expect(car.y).toBeCloseTo(0);

    const step = box((ramp.width - ramp.sidewalk) / 2, 0, -ramp.depth / 2, 0, 0, 0);
    const dx = Math.sin(ramp.yaw) * ramp.depth;
    const dz = Math.cos(ramp.yaw) * ramp.depth;
    const peak = walk(step, dx, dz, junctionWalls, surfaces, ramp.depth / 4);
    expect(peak.y).toBeCloseTo(ramp.height);
    const down = walk(peak, -dx, -dz, junctionWalls, surfaces, ramp.depth / 4);
    expect(down.y).toBeCloseTo(0);
  }
});

test('все направления городских и кольцевых узлов связаны проездом по дуге и пешком', () => {
  const keys = Object.keys(roadNodes) as (keyof typeof roadNodes)[];
  for (const key of keys.filter(id => /junction|corner|town-cross|town-maple-school|town-airport-access/.test(id))) {
    const { x, z } = roadNodes[key];
    const arms = new Set<number>();
    for (const road of roads) {
      road.points.slice(1).forEach((b, i) => {
        const a = road.points[i];
        if ((a.x - x) * (b.x - x) > 0 || (a.z - z) * (b.z - z) > 0) return;
        for (const point of [a, b]) {
          if (point.x !== x || point.z !== z) arms.add(Math.atan2(point.x - x, point.z - z));
        }
      });
    }
    expect(arms.size, key).toBeGreaterThanOrEqual(2);
    for (const from of arms) for (const to of arms) {
      if (from === to) continue;
      const radius = 8;
      const yaw = from + Math.PI;
      const start = { x: x + Math.sin(from) * radius, z: z + Math.cos(from) * radius, y: 0 };
      const end = { x: x + Math.sin(to) * radius, z: z + Math.cos(to) * radius };
      const center = walk(start, x - start.x, z - start.z, junctionWalls, surfaces, 2);
      const goal = walk(center, end.x - x, end.z - z, junctionWalls, surfaces, 2);
      expect(goal.x, key).toBeCloseTo(end.x);
      expect(goal.z, key).toBeCloseTo(end.z);
      const car = vehicle(start.x, start.z, yaw);
      car.speed = 3;
      const angle = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw));
      const distance = Math.abs(angle) < 0.01 ? 2 * radius : radius * Math.abs(angle);
      const steering = Math.round(Math.sin(angle)) * Math.atan(car.model.wheelbase / radius) * 1.3 / 0.55;
      // Почти нулевая тяга сохраняет скорость на дуге без торможения накатом.
      advanceVehicle(car, steering, 1e-8, distance / car.speed, junctionWalls, surfaces, groundSize);
      expect(car.x, key).toBeCloseTo(end.x);
      expect(car.z, key).toBeCloseTo(end.z);
    }
  }
});

test('луч камеры и видимая грань пандуса совпадают с опорой в обеих ориентациях', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    buildJunctions(scene);
    const mesh = scene.getMeshByName('junctions')!;
    for (const ramp of surfaces.filter(wall => wall.surface === 'ramp')) {
      const top = localBox(ramp)(0.64, 8, -ramp.depth / 4, 0, 0, 0);
      const floor = supportHeight(top, surfaces);
      expect(floor).toBeCloseTo(ramp.height / 4);
      const hit = segmentFraction(top, { ...top, y: 0 }, junctionWalls);
      expect(8 * (1 - hit)).toBeCloseTo(floor);
      const ray = new Ray(new Vector3(top.x, 8, top.z), Vector3.Down());
      expect(ray.intersectsMesh(mesh).pickedPoint!.y).toBeCloseTo(floor);
    }
  } finally {
    engine.dispose();
  }
});
