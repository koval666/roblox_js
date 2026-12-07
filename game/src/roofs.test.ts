import { expect, test } from 'vitest';
import { actionLabel, createWorld, currentTarget, step } from './game';
import { roofAccess } from './roofs';

const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const use = { ...idle, interactions: 1 };

for (const { pad, foot, landing, side } of roofAccess) {
  test(pad.id + ' — подъём, прогулка по крыше и спуск к улице', () => {
    const world = createWorld('island');
    const p = world.player;
    Object.assign(p, foot);
    world.yaw = foot.yaw;
    expect(currentTarget(world)?.id).toBe(pad.id + '-up');
    step(world, use, 1 / 60);
    expect(p.y).toBeCloseTo(landing.y);
    for (let i = 0; i < 60; i++) step(world, { ...idle, moveZ: 1 }, 1 / 60);
    expect(p.y).toBeCloseTo(landing.y);
    expect((landing.z - p.z) * side).toBeCloseTo(4);
    world.yaw = landing.yaw;
    for (let i = 0; i < 60; i++) step(world, { ...idle, moveZ: 1 }, 1 / 60);
    expect(currentTarget(world)?.id).toBe(pad.id + '-down');
    step(world, use, 1 / 60);
    expect(p).toMatchObject({ ...foot, yaw: landing.yaw });
    expect(world.resets).toBe(0);
  });
}

test('если под лестницей припарковались, спуск не переносит героя внутрь машины', () => {
  const { landing, foot } = roofAccess[0];
  const world = createWorld('island');
  Object.assign(world.player, landing);
  world.yaw = landing.yaw;
  Object.assign(world.vehicles[0].collider, foot);
  expect(actionLabel(currentTarget(world)!, world)).toBe('Выход перекрыт');
  step(world, use, 1 / 60);
  expect(world.player).toMatchObject(landing);
});
