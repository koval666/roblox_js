import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { createWorld, currentTarget, step } from './game';
import {
  createHelicopters, enterHelicopter, helicopterExits, leaveHelicopter, pilotSeat, syncHelicopter,
} from './helicopters';
import { landingClear, roofAccess } from './roofs';
import { buildHelicopters } from './roofsView';

const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };

for (const { pad, foot, side } of roofAccess.filter(({ pad }) => pad.id !== 'town-police-pad')) {
  test(pad.id + ' — от лестницы можно дойти до кабины, сесть и выйти', () => {
    const world = createWorld('island');
    const h = world.helicopters.find(h => h.id === pad.id + '-helicopter')!;
    const player = world.player;
    Object.assign(player, foot);
    world.yaw = foot.yaw;
    step(world, { ...idle, interactions: 1 }, 1 / 60);
    const exit = helicopterExits(h).find(exit => (exit.z - h.z) * side > 0)!;
    world.yaw = Math.atan2(exit.x - player.x, exit.z - player.z);
    const distance = Math.hypot(exit.x - player.x, exit.z - player.z);
    step(world, { ...idle, moveZ: 1 }, distance / 4);
    expect(player.x).toBeCloseTo(exit.x);
    expect(player.z).toBeCloseTo(exit.z);
    world.yaw = Math.atan2(h.x - player.x, h.z - player.z);
    expect(currentTarget(world)).toBe(h);
    step(world, { ...idle, interactions: 1 }, 1 / 60);
    expect(player).toMatchObject(pilotSeat(h));
    enterHelicopter(world, world.helicopters.find(other => other !== h)!);
    expect(world.piloting).toBe(h);
    step(world, { ...idle, interactions: 1 }, 1 / 60);
    expect(world.piloting).toBeUndefined();
    expect(landingClear(player, world.walls)).toBe(true);
    expect(player.y).toBeCloseTo(h.y);
  });
}

test('после перелёта на крышу полиции перемещаются препятствие, кресло и оба выхода', () => {
  const world = createWorld('island');
  const [h] = world.helicopters;
  const { pad, top } = roofAccess.find(({ pad }) => pad.id === 'town-police-pad')!;
  expect(landingClear(h.spawn, world.walls)).toBe(false);
  Object.assign(h, { x: pad.x, y: top, z: pad.z, yaw: Math.PI / 4 });
  syncHelicopter(h);
  expect(landingClear(h.spawn, world.walls)).toBe(true);
  expect(landingClear(h, world.walls)).toBe(false);
  enterHelicopter(world, h);
  expect(world.player).toMatchObject(pilotSeat(h));
  const [left, right] = helicopterExits(h);
  const blocks = [left, right].map(at => ({ ...at, width: 0.4, depth: 0.4, height: 2 }));
  world.walls.push(...blocks);
  leaveHelicopter(world);
  expect(world.piloting).toBe(h);
  expect(world.exitBlocked).toBe(true);
  world.walls.pop();
  leaveHelicopter(world);
  expect(world.player).toMatchObject(right);
  expect(world.exitBlocked).toBe(false);
});

test('винт и корпус перемещаются вместе, другой вертолёт остаётся на площадке', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const helicopters = createHelicopters();
    const [h, other] = helicopters;
    const sync = buildHelicopters(scene, helicopters);
    sync();
    const rotor = scene.getMeshByName(h.id + '-rotor')!;
    const angle = rotor.rotation.y;
    Object.assign(h, { x: 0, y: 19, z: 37, yaw: 0.7, rotorAngle: 0.5 });
    sync();
    rotor.computeWorldMatrix(true);
    expect(rotor.rotation.y - angle).toBeCloseTo(0.5);
    expect(rotor.absolutePosition.asArray()).toEqual([h.x, h.y, h.z]);
    const body = scene.getMeshByName(h.id)!;
    expect(body.rotation.y).toBe(h.yaw);
    expect(scene.getMeshByName(other.id)!.position).toEqual(new Vector3(other.x, other.y, other.z));
  } finally {
    engine.dispose();
  }
});
