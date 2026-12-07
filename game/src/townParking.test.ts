import { expect, test } from 'vitest';
import { blockGround, parkingLayout } from './blocks';
import { supportHeight } from './collision';
import { createWorld, currentTarget, step, type World } from './game';
import { localBox } from './structures';
import { exitPoints, syncVehicle, type Vehicle } from './vehicles';

const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const interact = { ...idle, interactions: 1 };
const dt = 1 / 60;
const holdingThrottle = 1e-8;

function enter(world: World, car: Vehicle) {
  world.yaw = Math.atan2(car.x - world.player.x, car.z - world.player.z);
  expect(currentTarget(world)).toBe(car);
  step(world, interact, 0);
  expect(world.driving).toBe(car);
}

function driveTo(world: World, car: Vehicle, target: { x: number; z: number }, direction: -1 | 1) {
  for (let frame = 0; frame < 720; frame++) {
    const remaining = direction * ((target.x - car.x) * Math.sin(car.yaw)
      + (target.z - car.z) * Math.cos(car.yaw));
    if (remaining <= Math.max(0.015, car.speed ** 2 / 24)) break;
    const throttle = Math.abs(car.speed) >= 3 ? holdingThrottle : 1;
    step(world, { ...idle, moveZ: direction * throttle }, dt);
  }
  step(world, { ...idle, handbrake: true }, 0.5);
  expect(car.speed).toBe(0);
  expect(car.airborne).toBe(false);
  expect(Math.hypot(target.x - car.x, target.z - car.z),
    `(${car.x.toFixed(2)}, ${car.z.toFixed(2)}) → (${target.x.toFixed(2)}, ${target.z.toFixed(2)})`).toBeLessThan(0.3);
}

// К крайнему месту в ТЦ удобнее подъехать с центрального въезда,
// обогнув стойку указателя двумя встречными дугами за ней.
function aroundPlazaSign(world: World, car: Vehicle, stop: { x: number; z: number }, direction: -1 | 1) {
  const radius = 5;
  const speed = 3;
  const entry = { x: 40.5, z: -62 };
  const angle = Math.acos(1 - (stop.z - entry.z) / (2 * radius));
  const aligned = { x: entry.x + 0.75 + 2 * radius * Math.sin(angle), z: stop.z };
  driveTo(world, car, direction === 1 ? entry : aligned, direction);
  step(world, { ...idle, moveZ: direction }, 0.5);
  const steering = Math.atan(car.model.wheelbase / radius) * (1 + speed / 10) / 0.55;
  for (const side of [-direction, direction]) {
    step(world, { ...idle, moveX: side * steering, moveZ: direction * holdingThrottle }, angle * radius / speed);
  }
}

const approaches = [
  { id: 'town-police-parking', road: 27 },
  { id: 'town-hospital-ambulance', road: 27, reverse: true },
  { id: 'town-motel-parking', road: -16 },
  { id: 'town-plaza-parking', road: 27 },
  { id: 'town-greasy-gary-parking', road: -16 },
];
const bays = approaches.flatMap(approach => {
  const pad = blockGround.find(area => area.id === approach.id)!;
  return Array.from({ length: pad.bays! }, (_, i) => ({ ...approach, pad, bay: i + 1 }));
});

test.each(bays)('$id, место $bay: с дороги на стоянку и обратно после повторной посадки',
  ({ id, pad, bay, road, reverse }) => {
    const world = createWorld('island');
    const carId = id === 'town-hospital-ambulance' && bay === 1 ? 'hospital-ambulance' : 'compact-west';
    const car = world.vehicles.find(vehicle => vehicle.id === carId)!;
    const { pitch, depth, centerZ } = parkingLayout(pad);
    const spot = localBox(pad)((bay - 0.5) * pitch - pad.width / 2, 0, centerZ, 0, 0, 0);
    const plazaSign = id === 'town-plaza-parking' && bay === 1;
    const perpendicular = Math.abs(Math.sin(spot.yaw)) > 0.5;
    const start = perpendicular ? { x: road, z: plazaSign ? -62 : spot.z } : { x: spot.x, z: road };
    const yaw = spot.yaw + (reverse && spot.x > road ? Math.PI : 0);
    Object.assign(car, { ...start, yaw, y: supportHeight({ ...start, y: 0 }, world.surfaces) });
    syncVehicle(car, world.surfaces);
    const exit = exitPoints(car)[0];
    Object.assign(world.player, { ...exit, y: supportHeight({ ...exit, y: exit.y + 1 }, world.surfaces) });
    enter(world, car);

    if (plazaSign) aroundPlazaSign(world, car, spot, 1);
    driveTo(world, car, spot, reverse ? -1 : 1);
    const footprint = localBox(car);
    for (const x of [-car.model.width / 2, car.model.width / 2]) {
      for (const z of [-car.model.depth / 2, car.model.depth / 2]) {
        const corner = footprint(x, 0, z, 0, 0, 0);
        const dx = corner.x - spot.x;
        const dz = corner.z - spot.z;
        expect(Math.abs(dx * Math.cos(spot.yaw) - dz * Math.sin(spot.yaw))).toBeLessThan(pitch / 2);
        expect(Math.abs(dx * Math.sin(spot.yaw) + dz * Math.cos(spot.yaw))).toBeLessThan(depth / 2);
      }
    }
    step(world, interact, 0);
    expect(world.driving).toBeUndefined();
    expect(world.exitBlocked).toBe(false);
    expect(world.player.swimming).toBe(false);
    enter(world, car);
    if (plazaSign) aroundPlazaSign(world, car, spot, -1);
    driveTo(world, car, start, reverse ? 1 : -1);
  },
);
