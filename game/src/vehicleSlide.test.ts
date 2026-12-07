import { expect, test } from 'vitest';
import { prisonFence } from './prison';
import { localBox, type WallBox } from './structures';
import { advanceVehicle, separated } from './vehicleMotion';
import { createVehicles, syncVehicle } from './vehicles';

const wall = { x: 0, y: 0, z: 0, yaw: 0, width: 0.02, height: 3, depth: 80 };
const parked = createVehicles()[1].collider;

function approach(obstacle: WallBox, side: number, direction: number, angle = 0.21, gap = 0.36) {
  const [car] = createVehicles();
  const reach = (Math.cos(angle) * car.model.width + Math.sin(angle) * car.model.depth) / 2;
  const start = obstacle.depth < 40 ? -(obstacle.depth + car.model.depth) / 2 - 0.1 : 0;
  const { x, z } = localBox(obstacle)(-side * (obstacle.width / 2 + reach + gap), 0, direction * start, 0, 0, 0);
  Object.assign(car, { x, y: 0, z, yaw: obstacle.yaw + angle * direction * side, speed: direction > 0 ? 16 : -6 });
  syncVehicle(car);
  return car;
}

test.each([
  ['прямая стена', wall], ['наклонная стена', { ...wall, yaw: 0.47 }],
  ['ограда тюрьмы', prisonFence[2]], ['стоящая машина', parked],
] as const)('%s — оба борта, передний и задний ход, 30/60/120 кадров/с', (_, obstacle) => {
  for (const side of [-1, 1]) for (const direction of [-1, 1]) {
    function route(fps: number) {
      const car = approach(obstacle, side, direction);
      const limit = Math.abs(car.speed);
      const pass = obstacle.depth < 40;
      const ticks = pass ? Math.ceil(30 * 3.2 * (obstacle.depth + 6) / limit) : 60;
      const points = [];
      let slowest = limit;
      let travel = 0;
      for (let i = 1; i <= ticks * (fps / 30); i++) {
        const { x, z } = car;
        advanceVehicle(car, 0, direction, 1 / fps, [car.collider, obstacle], [], 1000);
        expect(separated(car.collider, obstacle) || separated(obstacle, car.collider)).toBe(true);
        const along = direction * ((car.x - x) * Math.sin(obstacle.yaw) + (car.z - z) * Math.cos(obstacle.yaw));
        expect(along * fps).toBeGreaterThan(limit * 0.3);
        expect(Math.hypot(car.x - x, car.z - z) * fps).toBeLessThanOrEqual(limit + 1e-8);
        travel += along;
        slowest = Math.min(slowest, direction * car.speed);
        if (i % (fps / 30) === 0) points.push([car.x, car.z, car.speed, car.wheelAngle]);
      }
      expect(slowest).toBeLessThan(limit * 0.99);
      if (pass) expect(travel).toBeGreaterThan(obstacle.depth + car.model.depth + 0.1);
      else expect(direction * car.speed / limit).toBeCloseTo(direction > 0 ? 0.41 : 0.33, 1);
      return points;
    }
    const reference = route(120);
    expect(route(30)).toEqual(reference);
    expect(route(60)).toEqual(reference);
  }
});

test.each([30, 60, 120])('можно отрулить после почти параллельного касания при %s кадрах/с', fps => {
  for (const side of [-1, 1]) for (const direction of [-1, 1]) {
    const car = approach(wall, side, direction, 0.025, 0.01);
    const initialSpeed = Math.abs(car.speed);
    // При движении назад скорость вдоль стены снижается до 2 м/с.
    // Даём машине завершить манёвр и проверяем восстановление тяги.
    let slowest = initialSpeed;
    for (let i = 0; i < 1.5 * fps; i++) {
      advanceVehicle(car, i < fps / 3 ? 0 : -side, direction, 1 / fps, [wall], [], 1000);
      expect(separated(wall, car.collider)).toBe(true);
      slowest = Math.min(slowest, direction * car.speed);
      expect(direction * car.speed).toBeGreaterThan(initialSpeed * 0.3);
    }
    expect(direction * car.speed).toBeGreaterThan(slowest);
    expect(-side * car.x).toBeGreaterThan(1.8);
  }
});

test.each([30, 60, 120])('в тупике скольжение прекращается, можно выехать назад при %s кадрах/с', fps => {
  const car = approach(wall, 1, 1);
  const end = { ...wall, z: 10, yaw: Math.PI / 2 };
  for (let i = 0; i < fps; i++) {
    advanceVehicle(car, 0, 1, 1 / fps, [wall, end], [], 1000);
    expect(separated(wall, car.collider) && separated(end, car.collider)).toBe(true);
  }
  expect(car.speed).toBe(0);
  expect(car.z).toBeGreaterThan(7);
  const stopped = car.z;
  advanceVehicle(car, 0, -1, 0.5, [wall, end], [], 1000);
  expect(car.z).toBeLessThan(stopped - 0.7);
});
