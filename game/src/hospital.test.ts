import { expect, test } from 'vitest';
import { toggleDoor, updateDoor } from './doors';
import { createWorld, currentTarget, resetPlayer, step, type World } from './game';
import { agency, deskButton, panelReturn, stoolButton, storeroom, xray, xrayEntry } from './hospital';
import { islandSurface } from './island';
import { localBox } from './structures';

const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };

function enter(world: World) {
  const door = xray.doorway!;
  const start = localBox({ ...door, y: xray.bounds.y })(0, 0, -1.4, 0, 0, 0);
  Object.assign(world.player, { x: start.x, y: start.y, z: start.z });
  world.yaw = door.yaw;
  expect(currentTarget(world)?.id).toBe(xray.id + '-door');
  step(world, { ...idle, interactions: 1 }, 0.5);
  const approach = localBox(xray.bounds)(-0.72, 0, 0, 0, 0, 0);
  walkForward(world, (1.4 + xray.bounds.width / 2 + 0.72) / 4);
  expect(world.player.z).toBeCloseTo(approach.z);
  world.yaw = xray.bounds.yaw;
  use(world, xrayEntry);
  expect(world.hospitalRoom).toBe(storeroom);
}

test.each(['xray', 'operating-room'])('обе створки %s ждут освобождения проёма', suffix => {
  const world = createWorld('island');
  const door = world.doors.find(item => item.id === 'town-hospital-' + suffix + '-door')!;
  const frame = localBox({ ...door, y: door.hinge.y, yaw: door.hinge.yaw });
  const outside = frame(0, 0, -1.45, 0, 0, 0);
  expect(toggleDoor(door, outside)).toBe(true);
  updateDoor(door, outside, 1);
  for (const side of [-1, 1]) {
    const underLeaf = frame(side * 0.42, 0, 0.27, 0, 0, 0);
    expect(toggleDoor(door, underLeaf)).toBe(false);
  }
  expect(toggleDoor(door, outside)).toBe(true);
  updateDoor(door, frame(0.42, 0, 0.27, 0, 0, 0), 1);
  expect(door.isOpen).toBe(true);
  expect(door.secondLeaf?.progress).toBe(1);
  expect(toggleDoor(door, outside)).toBe(true);
  updateDoor(door, outside, 1);
  expect(door.secondLeaf?.progress).toBe(0);
});

function walkForward(world: World, seconds: number) {
  const frames = Math.ceil(seconds * 60);
  for (let i = 0; i < frames; i++) step(world, { ...idle, moveZ: 1 }, seconds / frames);
}

function use(world: World, target: typeof xrayEntry) {
  expect(currentTarget(world)?.id).toBe(target.id);
  step(world, { ...idle, interactions: 1 }, 1 / 60);
}

test('B06 — от двери МРТ через обе синие кнопки до берега Lake Madison', () => {
  const world = createWorld('island');
  enter(world);
  walkForward(world, 1);
  use(world, deskButton);
  expect(world.hospitalRoom).toBe(agency);
  walkForward(world, 1.25);
  use(world, stoolButton);
  expect(world.hospitalRoom).toBeUndefined();
  expect(islandSurface(world.player)).toBe('lake');
  expect(world.player.swimming).toBe(true);
  walkForward(world, 3);
  expect(world.player.swimming).toBe(false);
  expect(islandSurface(world.player)).toBe('mainland');
  expect(world.player.z).toBeLessThan(16);
  expect(world.resets).toBe(0);
});

test('можно вернуться через панель, но она недоступна из-за стены и в прыжке', () => {
  const world = createWorld('island');
  enter(world);
  world.yaw = Math.PI;
  use(world, panelReturn);
  expect(world.hospitalRoom).toBeUndefined();
  world.yaw = xray.bounds.yaw;
  expect(currentTarget(world)).toBe(xrayEntry);
  step(world, { ...idle, jump: true }, 1 / 60);
  expect(currentTarget(world)).not.toBe(xrayEntry);
  Object.assign(world.player, { x: xrayEntry.x - 0.8, z: xrayEntry.z, y: 0.01, grounded: true });
  world.yaw = Math.PI / 2;
  expect(currentTarget(world)).not.toBe(xrayEntry);
});

test('сброс из комнаты Agency возвращает управление на поверхность', () => {
  const world = createWorld('island');
  enter(world);
  walkForward(world, 1);
  use(world, deskButton);
  resetPlayer(world);
  expect(world.hospitalRoom).toBeUndefined();
  expect(world.player).toMatchObject(world.map.spawn);
});
