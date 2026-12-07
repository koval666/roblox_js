import { Ray } from '@babylonjs/core/Culling/ray';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { expect, test, vi } from 'vitest';
import { supportHeight } from './collision';
import { drive, enterCar } from './driving';
import { createWorld } from './game';
import { syncHelicopter } from './helicopters';
import { overpasses } from './junctions';
import { advanceRide, depart, stations, usePassage } from './metro';
import { startRest } from './rest';
import { roofAccess } from './roofs';
import { frameStats } from './shadowTest';
import { withoutTransportShadows } from './transportShadow';
import { syncVehicle } from './vehicles';
import { createView } from './view';

test('сравнение теней считает медиану и p95 по времени кадров', () => {
  const samples = Array.from({ length: 20 }, (_, i) => 20 - i);
  expect(frameStats(samples)).toBe('медиана 10.5 мс, p95 19.0 мс (20 кадров)');
});

function hit(mesh: AbstractMesh, x: number, y: number, z: number) {
  mesh.computeWorldMatrix(true);
  return new Ray(new Vector3(x, y + 0.4, z), Vector3.Down(), 0.8).intersectsMesh(mesh);
}

test('габариты и поворот теней всех машин, проезд под мостом и по мосту', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld('island');
    for (const car of world.vehicles) car.yaw = 0;
    const { scene, sync } = createView(engine, world);
    for (const car of world.vehicles) {
      const shade = scene.getMeshByName(car.id + '-shade')!;
      const update = vi.spyOn(shade, 'updateVerticesData');
      sync();
      expect(update).not.toHaveBeenCalled();
      const { x, y, z, model } = car;
      expect(hit(shade, x, y, z + model.depth / 2).hit).toBe(true);
      expect(hit(shade, x + model.width * 0.6, y, z).hit).toBe(false);
      car.yaw = Math.PI / 2;
      sync();
      expect(hit(shade, x + model.depth / 2, y, z).hit).toBe(true);
      expect(hit(shade, x, y, z + model.width * 0.6).hit).toBe(false);
    }
    const [car] = world.vehicles;
    const shade = scene.getMeshByName(car.id + '-shade')!;
    withoutTransportShadows.add(scene);
    sync();
    expect(shade.isEnabled()).toBe(false);
    withoutTransportShadows.delete(scene);
    sync();
    expect(shade.isEnabled()).toBe(true);
    const { x, z } = overpasses[0];
    for (const y of [0, 4.5]) {
      Object.assign(car, { x, y, z });
      sync();
      expect(hit(shade, x, y, z).pickedPoint?.y).toBeCloseTo(y ? 4.5005 : 0.0105, 4);
      expect(hit(shade, x, y ? 0 : 4.5, z).hit).toBe(false);
    }
  } finally {
    engine.dispose();
  }
});

test('при отрыве на гребне тень остаётся на скате и светлеет до приземления', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld('island');
    const [car] = world.vehicles;
    Object.assign(car, { x: 74, y: 0, z: -16, yaw: 0 });
    syncVehicle(car, world.surfaces);
    enterCar(world, car);
    const { scene, sync } = createView(engine, world);
    const shade = scene.getMeshByName(car.id + '-shade')!;
    const ramp = scene.getMeshByName('junctions')!;
    const parked = shade.material!.alpha;
    let lifted = false;
    for (let i = 0; i < 210; i++) {
      drive(world, 0, 1, 1 / 60);
      if (car.z < 4 || car.z > 15) continue;
      sync();
      for (const z of [car.z - 1, car.z, car.z + 1]) {
        const y = supportHeight({ x: car.x, y: Infinity, z }, world.surfaces);
        const top = hit(ramp, car.x, y, z).pickedPoint!.y;
        expect(hit(shade, car.x, y, z).pickedPoint?.y).toBeCloseTo(top + 0.0005, 4);
      }
      if (car.airborne) {
        lifted = true;
        expect(shade.material!.alpha).toBeLessThan(parked);
      }
    }
    expect(lifted).toBe(true);
    expect(shade.material!.alpha).toBeCloseTo(parked);
  } finally {
    engine.dispose();
  }
});

test('взлёт и посадка на другую крышу не оставляют след на предыдущем этаже', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld('island');
    const [h] = world.helicopters;
    const { scene, sync } = createView(engine, world);
    const shade = scene.getMeshByName(h.id + '-shade')!;
    const parked = shade.material!.alpha;
    const top = hit(shade, h.x, h.y, h.z).pickedPoint!.y;
    expect(top).toBeGreaterThan(h.y);
    const update = vi.spyOn(shade, 'updateVerticesData');
    h.y += 2;
    syncHelicopter(h);
    sync();
    expect(shade.material!.alpha).toBeLessThan(parked);
    expect(hit(shade, h.x, h.spawn.y, h.z).pickedPoint!.y).toBe(top);
    expect(update).not.toHaveBeenCalled();
    h.y += 8;
    syncHelicopter(h);
    sync();
    expect(shade.isEnabled()).toBe(false);
    const police = roofAccess.find(item => item.pad.id === 'town-police-pad')!;
    Object.assign(h, { x: police.pad.x, z: police.pad.z, y: police.top, yaw: Math.PI / 3 });
    syncHelicopter(h);
    sync();
    expect(shade.isEnabled()).toBe(true);
    expect(shade.material!.alpha).toBeCloseTo(parked);
    expect(hit(shade, h.x, h.y, h.z).pickedPoint!.y).toBeGreaterThan(h.y);
    expect(hit(shade, h.x, 0, h.z).hit).toBe(false);
  } finally {
    engine.dispose();
  }
});

test('в начале, в пути и после прибытия затемнены пути только под вагоном', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld('island');
    const [from, to] = stations;
    usePassage(world, from.id);
    world.player.rest = from.seats[0];
    startRest(world.player, world.player.rest);
    const { scene, sync } = createView(engine, world);
    const check = () => {
      sync();
      const station = world.metro.station!;
      const mesh = scene.getMeshByName(station.id + '-platform')!;
      const colors = mesh.getVerticesData('color')!;
      const indices = mesh.getIndices()!;
      function red(x: number, z: number) {
        const point = hit(mesh, station.x + x, station.y - 0.82, station.z + z);
        expect(point.hit).toBe(true);
        return colors[4 * indices[point.faceId * 3]];
      }
      for (const z of [0.5, 1.23, 3.17]) expect(red(0, z)).toBeLessThan(red(9, z));
    };
    check();
    depart(world, to.id);
    for (let second = 0; second < 3; second++) {
      advanceRide(world, 1);
      check();
    }
    expect(world.metro.station).toBe(to);
  } finally {
    engine.dispose();
  }
});
