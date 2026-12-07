import { Ray } from '@babylonjs/core/Culling/ray';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { fly, recoverFlight } from './flight';
import { createWorld, currentTarget, resetPlayer, step } from './game';
import {
  createHelicopters, enterHelicopter, helicopterExits, leaveHelicopter, pilotSeat, syncHelicopter,
} from './helicopters';
import { landingClear, roofAccess } from './roofs';
import { buildHelicopters } from './roofsView';
import { createView } from './view';

const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };

test('один пилот виден через кабину в полёте и на земле, после выхода и сброса снова идёт с тенью', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld('island');
    const { scene, sync } = createView(engine, world);
    const avatar = scene.getTransformNodeByName('player')!;
    const head = scene.getMeshByName('head')!;
    const shade = scene.getMeshByName('shade')!;
    const knee = scene.getTransformNodeByName('leftKnee')!;
    const leg = scene.getTransformNodeByName('leftLeg')!;
    for (const h of world.helicopters) {
      const hull = scene.getMeshByName(h.id)!;
      const glass = scene.getMeshByName(h.id + '-glass')!;
      function checkPilot() {
        sync();
        expect(scene.meshes.filter(mesh => mesh.name === 'head' && mesh.isEnabled())).toHaveLength(1);
        expect(shade.isEnabled()).toBe(false);
        expect(knee.rotation.x).toBeCloseTo(Math.PI / 2);
        expect(leg.rotation.x).toBeCloseTo(-Math.PI / 2);
        expect(avatar.rotation.y).toBe(h.yaw);
        const seat = pilotSeat(h);
        expect(avatar.position.asArray()).toEqual([seat.x, seat.y, seat.z]);
        hull.computeWorldMatrix(true);
        glass.computeWorldMatrix(true);
        expect(glass.material!.alpha).toBeLessThan(1);
        for (const mesh of avatar.getChildMeshes()) {
          if (!mesh.isEnabled()) continue;
          mesh.computeWorldMatrix(true);
          const bounds = mesh.getBoundingInfo().boundingBox;
          expect(bounds.minimumWorld.y).toBeGreaterThan(h.y + 0.59);
          expect(bounds.maximumWorld.y).toBeLessThan(h.y + 2.37);
        }
        const target = head.getAbsolutePosition();
        for (const angle of [0, Math.PI / 2, Math.PI]) {
          const outward = new Vector3(Math.sin(h.yaw + angle), 0, Math.cos(h.yaw + angle));
          const ray = new Ray(target.add(outward.scale(6)), outward.negate(), 6);
          expect(ray.intersectsMesh(glass).hit).toBe(true);
          expect(ray.intersectsMesh(hull).hit).toBe(false);
        }
      }
      enterHelicopter(world, h);
      checkPilot();
      fly(world, 1, 1, 1, 0.6);
      expect(h.airborne).toBe(true);
      checkPilot();
      expect(recoverFlight(world)).toBe(true);
      checkPilot();
      leaveHelicopter(world);
      sync();
      expect(knee.rotation.x).toBe(0);
      expect(shade.isEnabled()).toBe(true);
      enterHelicopter(world, h);
      fly(world, 0, 0, 1, 0.3);
      sync();
      resetPlayer(world);
      sync();
      expect(avatar.isEnabled()).toBe(true);
      expect(shade.isEnabled()).toBe(true);
      expect(knee.rotation.x).toBe(0);
      step(world, { ...idle, moveZ: 1 }, 0.1);
      sync(undefined, 0.1);
      expect(leg.rotation.x).toBeGreaterThan(0);
    }
  } finally {
    engine.dispose();
  }
});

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

test('после перелёта на крышу полиции перемещаются препятствие, кресло и все выходы', () => {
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
  const exits = helicopterExits(h);
  const blocks = exits.map(at => ({ ...at, width: 0.4, depth: 0.4, height: 2 }));
  world.walls.push(...blocks);
  leaveHelicopter(world);
  expect(world.piloting).toBe(h);
  expect(world.exitBlocked).toBe(true);
  world.walls.pop();
  leaveHelicopter(world);
  expect(world.player).toMatchObject(exits.at(-1)!);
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
