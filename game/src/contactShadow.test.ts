import { Ray } from '@babylonjs/core/Culling/ray';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { expect, test, vi } from 'vitest';
import { supportHeight } from './collision';
import { createWorld, step } from './game';
import { createInput } from './input';
import { overpasses, rises } from './junctions';
import { houseLevels, localBox } from './structures';
import { vehiclePoint } from './vehicles';
import { createView } from './view';

// Смотрим на верхний фрагмент, как при обычной проверке глубины при рендере.
function top(mesh: AbstractMesh, x: number, y: number, z: number) {
  mesh.computeWorldMatrix(true);
  const ray = new Ray(new Vector3(x, y + 0.7, z), Vector3.Down(), 1.4);
  return ray.intersectsMesh(mesh).pickedPoint?.y;
}

test('при ходьбе и беге тень поворачивается с телом, у стены не пропадает с моделью', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld();
    const { scene, sync } = createView(engine, world);
    const input = createInput();
    const avatar = scene.getTransformNodeByName('player')!;
    const shade = scene.getMeshByName('shade')!;
    scene.render();
    expect(shade.subMeshes[0].getBoundingInfo().boundingSphere).toBeDefined();
    const tick = () => {
      step(world, input.consume(), 1 / 60);
      sync(undefined, 1 / 60);
    };
    input.press('KeyD');
    for (let frame = 0; frame < 15; frame++) {
      if (frame === 7) input.press('ShiftLeft');
      tick();
      const { x, y, z } = world.player;
      const yaw = avatar.rotation.y;
      expect(top(shade, x + 0.54 * Math.cos(yaw), y, z - 0.54 * Math.sin(yaw))).toBeDefined();
      expect(top(shade, x + 0.54 * Math.sin(yaw), y, z + 0.54 * Math.cos(yaw))).toBeUndefined();
    }
    input.reset();
    const update = vi.spyOn(shade, 'updateVerticesData');
    for (let i = 0; i < 12; i++) {
      input.orbit(Math.PI / 6);
      tick();
      expect(shade.isEnabled()).toBe(true);
    }
    expect(update).not.toHaveBeenCalled();
    const house = world.map.objects.find(item => item.type === 'house')!;
    const innerWall = house.z + house.depth / 2 - house.wallThickness;
    Object.assign(world.player, { x: house.x, y: 0.01, z: innerWall - 0.61 });
    world.yaw = Math.PI;
    world.pitch = 0;
    sync();
    expect(avatar.isEnabled()).toBe(false);
    expect(shade.isEnabled()).toBe(true);
    expect(top(shade, house.x, 0, innerWall + house.wallThickness)).toBeUndefined();
  } finally {
    engine.dispose();
  }
});

test('тень на плитке, проезжей части, разметке и тротуаре повторяет верх покрытия', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld('island');
    const { scene, sync } = createView(engine, world);
    const shade = scene.getMeshByName('shade')!;
    expect(shade.isPickable).toBe(false);
    const check = (surface: string) => {
      const { x, y, z } = world.player;
      sync();
      const ground = top(scene.getMeshByName(surface)!, x, y, z)!;
      expect(ground).toBeGreaterThan(0);
      expect(top(shade, x, y, z)).toBeCloseTo(ground + 0.0005, 4);
    };
    check('town-park');
    const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
    Object.assign(world.player, { x: -15, z: 0 });
    step(world, idle, 1 / 60);
    sync();
    expect(world.player.swimming).toBe(true);
    expect(shade.isEnabled()).toBe(false);
    world.yaw = Math.PI / 2;
    for (let frame = 0; frame < 110; frame++) step(world, { ...idle, moveZ: 1 }, 1 / 60);
    sync();
    expect(world.player.swimming).toBe(false);
    expect(shade.isEnabled()).toBe(true);
    for (const x of [28, 27.2, 33.5]) {
      Object.assign(world.player, { x, z: 30 });
      check('roads');
    }
    const [ramp] = rises;
    const point = localBox(ramp)(1, ramp.height / 2, 0, 0, 0, 0);
    Object.assign(world.player, { x: point.x, y: point.y, z: point.z });
    check('junctions');
    for (const y of [0, 4.5]) {
      Object.assign(world.player, overpasses[0], { y });
      sync();
      const { x, z } = world.player;
      expect(top(shade, x, y, z)).toBeCloseTo(y ? 4.5005 : 0.0105, 4);
      expect(top(shade, x, y ? 0 : 4.5, z)).toBeUndefined();
    }
  } finally {
    engine.dispose();
  }
});

test('наклон, соседние ступени и верхний этаж получают отдельные участки тени', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld();
    const { scene, sync } = createView(engine, world);
    const shade = scene.getMeshByName('shade')!;
    const slope = world.map.objects.find(item => item.type === 'slope')!;
    const x = slope.x - slope.width / 2 + 1;
    const z = slope.z;
    const floor = (x: number) => supportHeight({ x, y: Infinity, z }, world.surfaces);
    Object.assign(world.player, { x, y: floor(x), z });
    sync();
    for (const u of [x - 0.3, x, x + 0.3]) {
      expect(top(shade, u, floor(u), z)).toBeCloseTo(floor(u) + 0.0005, 4);
    }
    const house = world.map.objects.find(item => item.type === 'house' && item.floors === 2)!;
    if (house.type !== 'house') throw new Error('Нет двухэтажного дома');
    const { steps, slabs } = houseLevels(house);
    for (const tread of [steps[6], slabs[0]]) {
      Object.assign(world.player, { x: tread.x, y: tread.y + tread.height, z: tread.z, yaw: tread.yaw });
      sync();
      for (const surface of tread === slabs[0] ? [tread] : steps.slice(5, 8)) {
        const { x, z, y, height } = surface;
        expect(top(shade, x, y + height, z)).toBeCloseTo(y + height + 0.0005, 4);
        expect(top(shade, x, 0, z)).toBeUndefined();
      }
    }
  } finally {
    engine.dispose();
  }
});

test('тень на капоте и крыше повёрнутой машины, при посадке и выходе', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld();
    const [car] = world.vehicles;
    Object.assign(car, { pitch: 0.12, roll: 0.03, yaw: 0.72 });
    const { scene, sync } = createView(engine, world);
    const shade = scene.getMeshByName('shade')!;
    const { height, cabin } = car.model;
    for (const [level, along] of [[cabin.beltHeight, cabin.frontBase + 0.33], [height, 0]]) {
      Object.assign(world.player, vehiclePoint(car, 0, level, along));
      sync();
      for (const offset of [-0.2, 0.2]) {
        const { x, y, z } = vehiclePoint(car, offset, level, along);
        expect(top(shade, x, y, z)).toBeCloseTo(y + 0.0005, 4);
      }
    }
    world.driving = car;
    sync();
    expect(shade.isEnabled()).toBe(false);
    world.driving = undefined;
    Object.assign(world.player, world.map.spawn);
    sync();
    expect(shade.isEnabled()).toBe(true);
  } finally {
    engine.dispose();
  }
});
