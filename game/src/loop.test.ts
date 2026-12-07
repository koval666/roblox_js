import { expect, test } from 'vitest';
import { createWorld, step } from './game';
import { createInput } from './input';
import { createLoop } from './loop';

function setup() {
  const world = createWorld();
  const input = createInput();
  const loop = createLoop((seconds) => step(world, input.consume(), seconds));
  loop.frame(0);
  return { world, input, loop };
}

test('за секунду при 30 и 60 кадрах/с блок проходит одинаковый путь', () => {
  function walk(fps: number) {
    const { world, input, loop } = setup();
    input.press('KeyW');
    input.press('ArrowRight');
    for (let i = 1; i <= fps; i++) loop.frame(i * 1000 / fps);
    return world.block;
  }
  const block = walk(30);
  expect(block).toEqual(walk(60));
  expect(Math.hypot(block.x, block.z)).toBeCloseTo(4);
});

test('короткое нажатие и повороты дождутся шага и не повторятся в том же кадре', () => {
  const { world, input, loop } = setup();
  const yaw = world.yaw;
  input.press('KeyE');
  input.press('KeyE');
  input.release('KeyE');
  input.orbit(0.1);
  loop.frame(5);
  expect(world.block.highlighted).toBe(false);
  expect(world.yaw).toBe(yaw);
  input.orbit(0.2);
  loop.frame(34);
  expect(world.block.highlighted).toBe(true);
  expect(world.yaw).toBeCloseTo(yaw + 0.3);
  loop.frame(50);
  expect(world.block.highlighted).toBe(true);
});

test('после паузы отсчёт начинается заново без остатка времени и старых действий', () => {
  const { world, input, loop } = setup();
  input.press('KeyA');
  input.press('KeyE');
  input.orbit(1);
  loop.frame(15);
  input.reset();
  loop.reset();
  input.press('KeyW');
  loop.frame(60_000);
  loop.frame(60_005);
  expect(world).toEqual(createWorld());
  loop.frame(60_017);
  expect(Math.hypot(world.block.x, world.block.z)).toBeCloseTo(4 / 60);
  expect(world.block.highlighted).toBe(false);
  expect(world.yaw).toBe(createWorld().yaw);
});
