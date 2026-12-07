import { expect, test } from 'vitest';
import { createWorld, step } from './game';
import { createInput } from './input';
import { createLoop } from './loop';

function setup() {
  const world = createWorld();
  const input = createInput();
  const interactions: number[] = [];
  const loop = createLoop((seconds) => {
    const actions = input.consume();
    interactions.push(actions.interactions);
    step(world, actions, seconds);
  });
  loop.frame(0);
  return { world, input, loop, interactions };
}

test('за секунду по диагонали при 30 и 60 кадрах/с персонаж проходит четыре метра', () => {
  function walk(fps: number) {
    const { world, input, loop } = setup();
    input.press('KeyW');
    input.press('ArrowRight');
    for (let i = 1; i <= fps; i++) loop.frame(i * 1000 / fps);
    return world.player;
  }
  const player = walk(30);
  const { spawn } = createWorld().map;
  expect(player).toEqual(walk(60));
  expect(Math.hypot(player.x - spawn.x, player.z - spawn.z)).toBeCloseTo(4);
});

test.each([
  ['KeyW', 'ArrowUp', 1, 0],
  ['KeyS', 'ArrowDown', -1, 0],
  ['KeyA', 'ArrowLeft', 0, 1],
  ['KeyD', 'ArrowRight', 0, -1],
] as const)('%s и %s задают направление относительно повёрнутой камеры', (key, arrow, dx, dz) => {
  for (const code of [key, arrow]) {
    const { world, input, loop } = setup();
    const { spawn } = world.map;
    expect(world.player).toMatchObject(spawn);
    input.orbit(Math.PI / 2 - world.yaw);
    input.press(code);
    loop.frame(250);
    expect(world.player.x - spawn.x).toBeCloseTo(dx);
    expect(world.player.z - spawn.z).toBeCloseTo(dz);
    expect(Math.sin(world.player.yaw)).toBeCloseTo(dx);
    expect(Math.cos(world.player.yaw)).toBeCloseTo(dz);
  }
});

test('короткое нажатие и повороты дождутся шага и не повторятся в том же кадре', () => {
  const { world, input, loop, interactions } = setup();
  const yaw = world.yaw;
  input.press('KeyE');
  input.press('KeyE');
  input.release('KeyE');
  const pitch = world.pitch;
  input.orbit(0.1, 0.2);
  loop.frame(5);
  expect(interactions).toEqual([]);
  expect(world.yaw).toBe(yaw);
  expect(world.pitch).toBe(pitch);
  input.orbit(0.2, -0.05);
  loop.frame(34);
  expect(interactions).toEqual([1, 0]);
  expect(world.yaw).toBeCloseTo(yaw + 0.3);
  expect(world.pitch).toBeCloseTo(pitch + 0.15);
  input.press('KeyE');
  input.release('KeyE');
  input.press('KeyE');
  loop.frame(50);
  expect(interactions).toEqual([1, 0, 2]);
});

test('после паузы отсчёт начинается заново без остатка времени и старых действий', () => {
  const { world, input, loop, interactions } = setup();
  input.press('KeyA');
  input.press('KeyE');
  input.orbit(1, 0.5);
  loop.frame(15);
  input.reset();
  loop.reset();
  input.press('KeyW');
  loop.frame(60_000);
  loop.frame(60_005);
  expect(world).toEqual(createWorld());
  loop.frame(60_017);
  expect(world.player.walkDistance).toBeCloseTo(4 / 60);
  expect(interactions).toEqual([0]);
  expect(world.yaw).toBe(createWorld().yaw);
  expect(world.pitch).toBe(createWorld().pitch);
});
