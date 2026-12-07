import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { expect, test } from 'vitest';
import { createWorld, resetPlayer, step } from './game';
import { createLoop } from './loop';
import { createView } from './view';

test('разворот в прыжке меняет курс сразу, а модель доворачивается до посадки', () => {
  const world = createWorld();
  const engine = new NullEngine();
  try {
    const { scene, sync } = createView(engine, world);
    const hero = scene.getTransformNodeByName('player')!;
    const actions = { moveX: 0, moveZ: 1, look: 0, tilt: 0, interactions: 0, jump: true };
    const loop = createLoop(dt => {
      step(world, actions, dt);
      actions.jump = false;
    });
    function frame(i: number) {
      sync(undefined, loop.frame(i * 1000 / 60));
    }
    frame(0);
    for (let i = 1; i <= 8; i++) frame(i);
    const before = world.player.z;
    actions.moveZ = -1;
    frame(9);
    expect(world.player.z).toBeLessThan(before);
    expect(world.player.grounded).toBe(false);
    expect(Math.abs(hero.rotation.y)).toBeGreaterThan(0);
    expect(Math.abs(hero.rotation.y)).toBeLessThan(Math.PI / 2);
    expect(hero.position.y).toBeCloseTo(world.player.y);
    for (let i = 10; i <= 60; i++) frame(i);
    expect(world.player.grounded).toBe(true);
    expect(Math.cos(hero.rotation.y)).toBeCloseTo(-1);
    actions.jump = true;
    frame(61);
    expect(world.player.verticalSpeed).toBeGreaterThan(0);
    resetPlayer(world);
    loop.reset();
    frame(100);
    expect(world.player.verticalSpeed).toBe(0);
    expect(hero.rotation.y).toBeCloseTo(world.map.spawn.yaw);
    expect(hero.position.y).toBeCloseTo(world.map.spawn.y);
  } finally {
    engine.dispose();
  }
});
