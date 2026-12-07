import { expect, test } from 'vitest';
import { createLoop } from './loop';
import { localBox, type WallBox } from './structures';
import { advanceVehicle, recoverVehicle } from './vehicleMotion';
import { createVehicles, syncVehicle, type Vehicle } from './vehicles';

function drive(car: Vehicle, throttle: number, seconds: number, steering = 0) {
  advanceVehicle(car, steering, throttle, seconds, [], [], 1000);
}

test('разгон до предела, накат и полная остановка без смены направления', () => {
  const [car] = createVehicles();
  drive(car, 1, 1);
  expect(car.speed).toBeCloseTo(6);
  expect(car.x - car.spawn.x).toBeCloseTo(3);
  drive(car, 1, 4);
  expect(car.speed).toBe(16);
  drive(car, 0, 1);
  expect(car.speed).toBeCloseTo(13);
  drive(car, 0, 5);
  expect(car.speed).toBe(0);
  const stopped = { ...car.collider };
  drive(car, 0, 1, 1);
  expect(car.collider).toEqual(stopped);
});

test('тормоз останавливает машину перед задним ходом, у него свой предел скорости', () => {
  const [car] = createVehicles();
  drive(car, 1, 1);
  drive(car, -1, 0.5);
  expect(car.speed).toBe(0);
  const stopped = car.x;
  drive(car, -1, 2);
  expect(car.speed).toBe(-6);
  expect(car.x).toBeCloseTo(stopped - 9);
  expect(car.wheelAngle).toBeCloseTo((car.x - car.spawn.x) / car.model.wheelRadius);
  drive(car, 1, 0.5);
  expect(car.speed).toBe(0);
});

test('накатом при повороте задним ходом курс меняется в противоположную сторону', () => {
  const [forward] = createVehicles();
  const [reverse] = createVehicles();
  drive(forward, 1, 1);
  drive(reverse, -1, 1);
  drive(forward, 0, 1, 1);
  drive(reverse, 0, 1, 1);
  expect(forward.yaw).toBeGreaterThan(forward.spawn.yaw);
  expect(reverse.yaw - reverse.spawn.yaw).toBeCloseTo(forward.spawn.yaw - forward.yaw);
  const lowSpeedAngle = forward.steering;
  drive(forward, 1, 2, 1);
  expect(forward.steering).toBeLessThan(lowSpeedAngle);
});

test('заезд с поворотом даёт один путь при 30, 60 и 144 кадрах в секунду', () => {
  function route(fps: number) {
    const [car] = createVehicles();
    const loop = createLoop(seconds => drive(car, 1, seconds, 0.5));
    for (let frame = 0; frame <= fps * 4; frame++) loop.frame(frame * 1000 / fps);
    return car;
  }
  expect(route(30)).toEqual(route(60));
  expect(route(144)).toEqual(route(60));
});

test.each([0, Math.PI / 4])('на полной скорости кузов упирается в тонкую стену под углом %s', yaw => {
  const [car] = createVehicles();
  const wall = { ...localBox(car)(0, 0, 7, 12, 3, 0.01), yaw: car.yaw + yaw };
  car.speed = 16;
  advanceVehicle(car, 0, 1, 1, [car.collider, wall], [], 120);
  const stop = wall.x - car.model.depth / 2 - Math.tan(yaw) * car.model.width / 2
    - wall.depth / (2 * Math.cos(yaw));
  expect(car.x).toBeLessThanOrEqual(stop);
  expect(car.x).toBeGreaterThan(stop - 0.14);
  expect(car.speed).toBe(0);
  expect(car.collider.x).toBe(car.x);
  advanceVehicle(car, 0, -1, 0.5, [car.collider, wall], [], 120);
  expect(car.x).toBeLessThan(stop - 0.7);
});

test('машина проходит под перекрытием и останавливается перед другим автомобилем', () => {
  const [car, parked] = createVehicles();
  Object.assign(parked, { x: car.x + 10, z: car.z, yaw: 0 });
  syncVehicle(parked);
  const bridge = localBox(car)(0, 3, 5, 10, 0.5, 8);
  advanceVehicle(car, 0, 1, 3, [car.collider, parked.collider, bridge], [], 120);
  const gap = parked.x - parked.model.width / 2 - car.x - car.model.depth / 2;
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThan(0.14);
  expect(car.speed).toBe(0);
  expect(parked.x).toBe(car.spawn.x + 10);
});

test('машина поднимается по склону на полной скорости и съезжает с вершины', () => {
  const [car] = createVehicles();
  const hill: WallBox = { ...localBox(car)(0, -car.y, 6, 12, 4, 12), surface: 'slope' };
  car.speed = 16;
  for (const y of [2, 4, 4, 4, 2, 0]) {
    advanceVehicle(car, 0, 1, 0.125, [hill], [hill], 120);
    expect(car.y).toBeCloseTo(y);
    expect(car.collider.y).toBe(car.y);
  }
});

test('у края карты учитывается весь повёрнутый кузов', () => {
  const [car] = createVehicles();
  car.yaw = Math.PI / 4;
  advanceVehicle(car, 0, 1, 5, [], [], 40);
  const outerX = car.x + (car.model.width + car.model.depth) * Math.SQRT1_2 / 2;
  expect(outerX).toBeLessThanOrEqual(20);
  expect(outerX).toBeGreaterThan(19.86);
  expect(car.speed).toBe(0);
});

test('при занятом старте восстановление находит свободное место на той же дороге', () => {
  const [car, parked] = createVehicles();
  const road: WallBox = { ...localBox(car)(0, -0.1, 0, 8, 0.1, 30), surface: 'flat' };
  drive(car, 1, 1, 1);
  Object.assign(parked, car.spawn);
  syncVehicle(parked);
  expect(recoverVehicle(car, [road, parked.collider, car.collider], [road], 120)).toBe(true);
  expect(Math.abs(car.x - parked.x)).toBeGreaterThanOrEqual(car.model.depth);
  expect(car.z).toBeCloseTo(car.spawn.z);
  expect(car).toMatchObject({ yaw: car.spawn.yaw, speed: 0, steering: 0, wheelAngle: 0 });
  expect(car.collider).toMatchObject({ x: car.x, y: car.y, z: car.z, yaw: car.yaw });
  expect(recoverVehicle(car, [road, car.collider], [road], 120)).toBe(true);
  expect(car.x).toBe(car.spawn.x);
  expect(car.y).toBeCloseTo(car.spawn.y);
});

test('если вся парковка перекрыта, восстановление оставляет машину на прежнем месте', () => {
  const [car] = createVehicles();
  drive(car, 1, 3);
  const obstacle = localBox(car.spawn)(0, 0, 0, 40, 5, 40);
  const original = structuredClone(car);
  expect(recoverVehicle(car, [obstacle], [], 120)).toBe(false);
  expect(car).toEqual(original);
});
