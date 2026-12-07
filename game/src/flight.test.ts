import { expect, test } from 'vitest';
import { fly, recoverFlight, resetFlight } from './flight';
import { createWorld, currentTarget, resetPlayer, step } from './game';
import { enterHelicopter, leaveHelicopter, pilotSeat, syncHelicopter } from './helicopters';
import { islandBounds } from './island';
import { landingClear, roofAccess } from './roofs';
import { localBox } from './structures';

const police = roofAccess.find(({ pad }) => pad.id === 'town-police-pad')!;

test.each([0, 1])('вертолёт %i летит к полиции и обратно, после сброса герой снова может прыгать', index => {
  const world = createWorld('island');
  const h = world.helicopters[index];
  const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
  enterHelicopter(world, h);
  for (const destination of [police.pad, h.spawn]) {
    const dx = destination.x - h.x;
    const dz = destination.z - h.z;
    const turn = Math.atan2(dx, dz) - h.yaw;
    step(world, { ...idle, lift: 1 }, 2);
    step(world, { ...idle, moveX: Math.sign(turn) }, Math.abs(turn) / (Math.PI / 2));
    // Ускорение и торможение симметричны, на обоих маршрутах успеваем набрать 20 м/с.
    step(world, { ...idle, moveZ: 1 }, Math.hypot(dx, dz) / 20);
    step(world, idle, 1.5);
    step(world, { ...idle, lift: -1 }, 4);
    expect(h.x).toBeCloseTo(destination.x);
    expect(h.z).toBeCloseTo(destination.z);
    expect(h.airborne).toBe(false);
    step(world, { ...idle, interactions: 1 }, 1 / 60);
    expect(world.piloting).toBeUndefined();
    world.yaw = Math.atan2(h.x - world.player.x, h.z - world.player.z);
    step(world, { ...idle, interactions: 1 }, 1 / 60);
    expect(world.piloting).toBe(h);
  }
  step(world, { ...idle, lift: 1 }, 1);
  resetPlayer(world);
  expect(world.piloting).toBeUndefined();
  for (const craft of world.helicopters) expect(craft).toMatchObject({ ...craft.spawn, airborne: false });
  const { x, z } = world.player;
  step(world, { ...idle, moveZ: 1, run: true, jump: true }, 0.05);
  expect(world.player.y).toBeGreaterThan(0);
  expect(Math.hypot(world.player.x - x, world.player.z - z)).toBeCloseTo(0.35);
});

function pilot() {
  const world = createWorld('island');
  const [h, other] = world.helicopters;
  enterHelicopter(world, h);
  return { world, h, other };
}

test('больница → полиция, инерция и зависание при 30, 60 и 120 кадрах/с', () => {
  function route(fps: number) {
    const { world, h, other } = pilot();
    const points: (number | boolean)[][] = [];
    const initialView = world.yaw;
    function command(turn: number, forward: number, lift: number, duration: number) {
      for (let i = 1; i <= duration * fps; i++) {
        fly(world, turn, forward, lift, 1 / fps);
        if (i % (fps / 30) === 0) {
          const { x, y, z, yaw, speed, verticalSpeed, airborne, rotorAngle } = h;
          points.push([x, y, z, yaw, speed, verticalSpeed, airborne, rotorAngle]);
        }
      }
    }
    command(-1, 0, 1, 1);
    expect(world.yaw).toBe(initialView);
    expect(h.rotorAngle).toBeGreaterThan(0);
    const height = h.y;
    leaveHelicopter(world);
    expect(world.piloting).toBe(h);
    command(0, 1, 0, 2);
    expect(h.y).toBeGreaterThan(height);
    const { y, z } = h;
    command(0, 0, 0, 2);
    expect(h).toMatchObject({ verticalSpeed: 0, speed: 0, y, airborne: true });
    expect(h.z).toBeLessThan(z);
    expect(h.z).toBeCloseTo(police.pad.z);
    expect(world.player).toMatchObject({ ...pilotSeat(h), grounded: false });
    expect(landingClear(h.spawn, world.walls)).toBe(true);
    command(0, 0, -1, 2);
    expect(h).toMatchObject({ airborne: false, y: police.top, verticalSpeed: 0, speed: 0 });
    expect(h.collider).toMatchObject({ x: h.x, y: h.y, z: h.z, yaw: h.yaw });
    expect(other).toMatchObject({ ...other.spawn, rotorAngle: 0 });
    leaveHelicopter(world);
    expect(world.piloting).toBeUndefined();
    expect(world.player).toMatchObject({ grounded: true, y: police.top });
    expect(landingClear(world.player, world.walls)).toBe(true);
    return points;
  }
  const reference = route(120);
  expect(route(30)).toEqual(reference);
  expect(route(60)).toEqual(reference);
});

test('площадка занята, под полозьями обрыв, вода, лестница или крутой скат — только зависание', () => {
  const { world, h, other } = pilot();
  const cases = [
    { x: other.x, z: other.z, top: other.y + other.collider.height },
    { x: police.pad.x + police.roof.depth / 2 - 0.1, z: police.pad.z, top: police.top },
    { x: -176, z: 57, top: 0 },
    { x: 320, z: 20, top: 0 },
    { x: police.landing.x, z: police.landing.z, top: police.top },
    { x: -143, z: 129, top: 9 },
    { x: 43, z: 97, top: 2.25 },
    { x: 67, z: 270.1, top: 0.14 },
  ];
  for (const { x, z, top } of cases) {
    Object.assign(h, { x, z, y: 24, airborne: true });
    syncHelicopter(h);
    fly(world, 0, 0, -1, 5);
    expect(h.y).toBeGreaterThan(top);
    expect(h.verticalSpeed).toBe(0);
    expect(h.airborne).toBe(true);
    leaveHelicopter(world);
    expect(world.piloting).toBe(h);
    fly(world, 0, 0, 1, 0.5);
    expect(h.verticalSpeed).toBeGreaterThan(0);
  }
});

test('вертолёт останавливается над скатами жилого дома и не садится на скрытое перекрытие', () => {
  const { world, h } = pilot();
  for (const roof of ['gable', 'hip']) {
    const house = world.map.objects.find(object => object.type === 'house' && object.roof === roof)!;
    Object.assign(h, { x: house.x, z: house.z, y: 15, airborne: true });
    syncHelicopter(h);
    fly(world, 0, 0, -1, 3);
    expect(h).toMatchObject({ airborne: true, verticalSpeed: 0 });
    expect(h.y).toBeGreaterThan(house.height + 1.8);
  }
});

test.each([
  ['крыша школы без лестницы', -25, 72, 7.58, 0.63],
  ['мост между перилами', 27, 97, 4.5, Math.PI / 2],
  ['настил над водой', 67, 259.5, 0.14, 0],
  ['узкий причал острова', -25, 319, 0.14, 0],
  ['навес заправки', 86.5, -31.5, 4.1, Math.PI / 2],
  ['плоская вершина', -143, 150, 18, 0],
  ['суша', 22, 55, 0, 0],
  ['площадка полиции', 0, 37, 7.38, 0],
] as const)('%s — посадка, прогулка и повторный взлёт обоих вертолётов', (_, x, z, y, yaw) => {
  const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
  const use = { ...idle, interactions: 1 };
  for (const index of [0, 1]) {
    const world = createWorld('island');
    const h = world.helicopters[index];
    enterHelicopter(world, h);
    Object.assign(h, { x, z, y: y + 8, yaw, airborne: true });
    syncHelicopter(h);
    fly(world, 0, 0, -1, 2);
    expect(h).toMatchObject({ airborne: false, verticalSpeed: 0 });
    expect(h.y).toBeCloseTo(y);
    step(world, use, 1 / 60);
    expect(world.piloting).toBeUndefined();
    const p = world.player;
    expect(landingClear(p, world.walls)).toBe(true);
    const start = { ...p };
    step(world, { ...idle, moveZ: 1 }, 0.15);
    expect(Math.hypot(p.x - start.x, p.z - start.z)).toBeCloseTo(0.6);
    expect(p).toMatchObject({ grounded: true, swimming: false, y: h.y });
    step(world, { ...idle, moveZ: -1 }, 0.15);
    world.yaw = Math.atan2(h.x - p.x, h.z - p.z);
    expect(currentTarget(world)).toBe(h);
    step(world, use, 1 / 60);
    step(world, { ...idle, lift: 1 }, 0.5);
    expect(world.piloting).toBe(h);
    expect(h.y).toBeGreaterThan(y);
    expect(h.airborne).toBe(true);
  }
});

test('для посадки нужны сплошная опора, свободный выход и место для винта', () => {
  const { world, h } = pilot();
  const at = { x: 22, y: 0, z: 55, yaw: 0 };
  const box = localBox(at);
  const deck = { ...box(0, 5, 0, 9, 0.2, 9), surface: 'flat' as const };
  for (const parts of [
    [box(0, 0, 0, 9, 5.2, 9)],
    [{ ...deck, depth: 4.4, z: 52.7 }, { ...deck, depth: 4.4, z: 57.3 }],
    [{ ...deck, z: 57.2 }],
    [{ ...deck, width: 2.4, depth: 5 }],
    [deck, box(4, 5.2, 0, 0.2, 3, 0.2)],
  ]) {
    const surfaces = parts.filter(part => part.surface);
    world.walls.push(...parts);
    world.surfaces.push(...surfaces);
    Object.assign(h, at, { y: 14, airborne: true });
    syncHelicopter(h);
    fly(world, 0, 0, -1, 3);
    expect(h).toMatchObject({ airborne: true, verticalSpeed: 0 });
    expect(h.y).toBeGreaterThan(5.2);
    leaveHelicopter(world);
    expect(world.piloting).toBe(h);
    world.walls.splice(-parts.length);
    if (surfaces.length) world.surfaces.splice(-surfaces.length);
  }
});

test('тонкие стена и потолок останавливают полёт, можно отлететь назад', () => {
  const { world, h } = pilot();
  const box = localBox(h);
  const wall = box(0, 0, 8, 20, 20, 0.01);
  const ceiling = box(0, 9, 0, 20, 0.01, 20);
  world.walls.push(wall, ceiling);
  fly(world, 0, 1, 1, 3);
  expect(h).toMatchObject({ speed: 0, verticalSpeed: 0, airborne: true });
  expect(h.y + h.collider.height).toBeLessThan(ceiling.y);
  expect(h.x - h.collider.depth / 2).toBeGreaterThan(wall.x);
  const { x, y } = h;
  fly(world, 0, -1, -1, 0.5);
  expect(h.x).toBeGreaterThan(x);
  expect(h.y).toBeLessThan(y);
});

test.each([0, 1])('вертолёт %i скользит вдоль препятствия на уровне винта и может отвернуть', index => {
  const world = createWorld('island');
  const h = world.helicopters[index];
  enterHelicopter(world, h);
  for (const yaw of [0, 0.7]) for (const side of [-1, 1]) for (const direction of [-1, 1]) {
    const start = { x: 0, y: 40, z: 0, yaw };
    const offset = yaw ? 4.56 : 4.6;
    const wall = localBox(start)(side * offset, 2.95, 0, 0.02, 0.05, 80);
    world.walls.push(wall);
    function route(fps: number) {
      Object.assign(h, start, { airborne: true, yaw: yaw + direction * side * 0.32, speed: direction * 20 });
      syncHelicopter(h);
      const across = () => side * (h.x * Math.cos(yaw) - h.z * Math.sin(yaw));
      const along = () => direction * (h.x * Math.sin(yaw) + h.z * Math.cos(yaw));
      for (let i = 0; i < fps; i++) {
        const before = along();
        fly(world, 0, direction, 0, 1 / fps);
        expect(across()).toBeLessThanOrEqual(offset - 0.01 - 4.55 + 1e-8);
        expect((along() - before) * fps).toBeGreaterThan(14);
        expect((along() - before) * fps).toBeLessThan(20);
      }
      expect(direction * h.speed).toBeLessThan(19);
      expect(h.rotorAngle).toBeGreaterThan(0);
      for (let i = 0; i < fps / 2; i++) fly(world, -direction * side, direction, 0, 1 / fps);
      expect(across()).toBeLessThan(-0.9);
      return [h.x, h.z, h.yaw, h.speed];
    }
    const reference = route(120);
    expect(route(60)).toEqual(reference);
    expect(route(30)).toEqual(reference);
    world.walls.pop();
  }
});

test.each([30, 60, 120])('винты расходятся по касательной, в тупике скольжение прекращается при %i кадрах/с', fps => {
  const { world, h, other } = pilot();
  Object.assign(h, { x: 0, y: 40, z: 0, yaw: 0.32, speed: 20, airborne: true });
  Object.assign(other, { x: 9.11, y: 40, z: 0 });
  syncHelicopter(h);
  syncHelicopter(other);
  for (let i = 0; i < fps / 3; i++) {
    fly(world, 0, 1, 0, 1 / fps);
    expect(Math.hypot(h.x - other.x, h.z - other.z)).toBeGreaterThanOrEqual(9.1);
  }
  expect(h.z).toBeGreaterThan(5);
  const box = localBox({ ...h, yaw: 0 });
  world.walls.push(box(4.6, 0, 0, 0.02, 5, 30), box(0, 0, 8, 30, 5, 0.02));
  const z = h.z;
  for (let i = 0; i < fps; i++) fly(world, 0, 1, 0, 1 / fps);
  expect(h.speed).toBe(0);
  expect(h.z - z).toBeGreaterThan(3);
  expect(h.z - z).toBeLessThanOrEqual(8 - 0.01 - 4.55);
  fly(world, -1, 1, 0, 0.2);
  expect(h.yaw).toBeLessThan(0.01);
});

test('над ограждением сохраняется граница острова, при развороте можно вернуться', () => {
  const { world, h } = pilot();
  Object.assign(h, { x: islandBounds.min.x + 6, y: 98, airborne: true });
  syncHelicopter(h);
  fly(world, 0, 1, 1, 2);
  expect(h).toMatchObject({ speed: 0, verticalSpeed: 0, airborne: true });
  expect(h.x - h.collider.depth / 2).toBeGreaterThan(islandBounds.min.x);
  const { x, y } = h;
  fly(world, 1, 0, 0, 2);
  fly(world, 0, 1, -1, 1);
  expect(h.x).toBeGreaterThan(x);
  expect(h.y).toBeLessThan(y);
});

test('восстановление с пилотом и сброс в полёте обходят занятую исходную площадку', () => {
  for (const reset of [false, true]) {
    const { world, h, other } = pilot();
    fly(world, 1, 1, 1, 2);
    Object.assign(other, h.spawn);
    syncHelicopter(other);
    if (reset) {
      resetFlight(world);
      expect(world.piloting).toBeUndefined();
    } else {
      expect(recoverFlight(world)).toBe(true);
      expect(world.piloting).toBe(h);
      expect(world.player).toMatchObject({ ...pilotSeat(h), grounded: true });
      expect(world.yaw).toBe(h.yaw);
      leaveHelicopter(world);
      expect(world.piloting).toBeUndefined();
    }
    expect(other).toMatchObject(h.spawn);
    expect(h).toMatchObject({ airborne: false, speed: 0, verticalSpeed: 0 });
    expect(h.collider).toMatchObject({ x: police.pad.x, y: police.top, z: police.pad.z });
  }
});
