import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { expect, test } from 'vitest';
import { walk } from './collision';
import { actionLabel, createWorld, currentTarget, step } from './game';
import { publicInteriors } from './publicRooms';
import { schoolAuditoriumId, schoolStage, schoolStageSwitchId } from './school';
import { localBox } from './structures';
import { createView } from './view';

test('соседние двери ведут к подсобке и залу, а между рядами можно пройти на сцену', () => {
  const { rooms } = publicInteriors.find(({ building }) => building.id === 'town-school')!;
  const janitor = rooms.find(({ id }) => id === 'town-school-janitor')!;
  const auditorium = rooms.find(({ id }) => id === schoolAuditoriumId)!;
  expect(janitor.label).toBe('Janitor');
  expect(auditorium.label).toBe('Auditorium');
  expect(janitor.doorway?.x).toBeCloseTo(auditorium.doorway!.x);
  expect(janitor.bounds.y).toBe(auditorium.bounds.y);
  expect(janitor.bounds.z + janitor.bounds.depth / 2).toBeCloseTo(auditorium.bounds.z - auditorium.bounds.depth / 2);

  const world = createWorld('island');
  const furniture = world.publicFurnished.find(({ building }) => building.id === 'town-school')!;
  expect(furniture.rooms.find(({ id }) => id === janitor.id)!.cabinets).toHaveLength(1);
  expect(furniture.rooms.find(({ id }) => id === auditorium.id)!.places).toHaveLength(4);
  const start = localBox(auditorium.bounds)(-4, 0, 0, 0, 0, 0);
  const stage = schoolStage(auditorium.bounds);
  const performer = walk(start, stage.x - start.x, stage.z - start.z, world.walls, world.surfaces, 1);
  expect(performer.x).toBeCloseTo(stage.x);
  expect(performer.z).toBeCloseTo(stage.z);
  expect(performer.y).toBeCloseTo(stage.y + stage.height);
});

test('пульт включает только свет сцены, затем возвращает его в исходное состояние', () => {
  const world = createWorld('island');
  const control = world.switches.find(({ id }) => id === schoolStageSwitchId)!;
  const approach = localBox(control)(0, -1.16, 1.05, 0, 0, 0);
  Object.assign(world.player, approach);
  world.yaw = approach.yaw + Math.PI;
  expect(currentTarget(world)).toBe(control);
  expect(actionLabel(control, world)).toBe('Включить свет сцены');

  const engine = new NullEngine();
  try {
    const { scene, sync } = createView(engine, world);
    const spot = scene.getLightByName('town-school-stage-spot')!;
    expect(spot.isEnabled()).toBe(false);
    expect(spot.includedOnlyMeshes).toHaveLength(2);
    const input = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 };
    step(world, input, 1 / 60);
    sync();
    expect(world.switches.filter(({ on }) => on)).toEqual([control]);
    expect(actionLabel(control, world)).toBe('Выключить свет сцены');
    expect(spot.isEnabled()).toBe(true);
    step(world, input, 1 / 60);
    sync();
    expect(control.on).toBe(false);
    expect(spot.isEnabled()).toBe(false);
  } finally {
    engine.dispose();
  }
});
