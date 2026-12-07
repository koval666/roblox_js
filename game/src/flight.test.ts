import { expect, test } from 'vitest';
import { fly, recoverFlight, resetFlight } from './flight';
import { createWorld, resetPlayer, step } from './game';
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

test('площадка занята, под полозьями обрыв, вода, лестница или крыша без спуска — только зависание', () => {
  const { world, h, other } = pilot();
  const cases = [
    { x: other.x, z: other.z, top: other.y + other.collider.height },
    { x: police.pad.x + police.roof.depth / 2 - 0.1, z: police.pad.z, top: police.top },
    { x: -176, z: 57, top: 0 },
    { x: 320, z: 20, top: 0 },
    { x: police.landing.x, z: police.landing.z, top: police.top },
    { x: -25, z: 72, top: 7.4 },
  ];
  for (const { x, z, top } of cases) {
    Object.assign(h, { x, z, y: 18, airborne: true });
    syncHelicopter(h);
    fly(world, 0, 0, -1, 4);
    expect(h.y).toBeGreaterThan(top);
    expect(h.verticalSpeed).toBe(0);
    expect(h.airborne).toBe(true);
    leaveHelicopter(world);
    expect(world.piloting).toBe(h);
    fly(world, 0, 0, 1, 0.5);
    expect(h.verticalSpeed).toBeGreaterThan(0);
  }
});

test('на ровной суше можно сесть, выйти и взлететь повторно', () => {
  const { world, h } = pilot();
  Object.assign(h, { x: 22, z: 55, y: 15, airborne: true });
  syncHelicopter(h);
  fly(world, 0, 0, -1, 3);
  expect(h).toMatchObject({ airborne: false, y: 0 });
  leaveHelicopter(world);
  expect(world.piloting).toBeUndefined();
  enterHelicopter(world, h);
  fly(world, 0, 0, 1, 0.5);
  expect(h.airborne).toBe(true);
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
