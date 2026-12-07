import { playerHeight, playerRadius, segmentFraction, supportHeight } from './collision';
import { driverSeat, exitPoints, type Vehicle } from './vehicles';
import type { World } from './game';
import { createChaseCamera } from './chaseCamera';
import { advanceVehicle, recoverVehicle } from './vehicleMotion';
import { atWaterLevel, canDriveOnIsland } from './swim';

export function recoverCar(world: World) {
  const car = world.driving;
  const canDrive = world.location === 'island' ? canDriveOnIsland : undefined;
  if (!car || !recoverVehicle(car, world.walls, world.surfaces, world.groundSize, canDrive)) return false;
  Object.assign(world.player, driverSeat(car));
  world.chaseCamera = createChaseCamera();
  world.yaw = car.yaw;
  world.pitch = 0.32;
  world.carExitRequested = false;
  world.exitBlocked = false;
  return true;
}

export function drive(world: World, steer: number, throttle: number, seconds: number, handbrake = false) {
  const car = world.driving;
  if (!car) return;
  const canDrive = world.location === 'island' ? canDriveOnIsland : undefined;
  advanceVehicle(car, steer, throttle, seconds, world.walls, world.surfaces, world.groundSize,
    canDrive, handbrake, world.carExitRequested);
  Object.assign(world.player, driverSeat(car));
  if (car.speed !== 0) world.exitBlocked = false;
  if (world.carExitRequested && !car.airborne && car.speed === 0) leaveCar(world);
}

export function enterCar(world: World, car: Vehicle) {
  if (world.driving || world.player.rest || world.player.swimming) return;
  world.driving = car;
  world.chaseCamera = createChaseCamera();
  world.yaw = car.yaw;
  world.pitch = 0.32;
  Object.assign(world.player, driverSeat(car), { walkDistance: 0 });
}

export function leaveCar(world: World) {
  const car = world.driving;
  if (!car) return;
  world.carExitRequested = car.airborne || car.speed !== 0;
  if (world.carExitRequested) return;
  car.slipAngle = 0;
  for (const exit of exitPoints(car)) {
    const sill = exit.y;
    exit.y = supportHeight({ ...exit, y: sill + 1 }, world.surfaces);
    if (Math.abs(exit.y - sill) > 0.65 || Math.max(Math.abs(exit.x), Math.abs(exit.z)) > world.groundSize / 2 - playerRadius) continue;
    // Перекрытие над выходом должно оставлять место для стоящего игрока.
    const obstacles = world.walls.filter(wall => wall !== car.collider && wall.surface !== 'slope' && wall.surface !== 'ramp'
      && (!wall.surface || wall.y + wall.height > exit.y + 0.02));
    const from = { ...exit, y: exit.y + playerRadius };
    const to = { ...exit, y: exit.y + playerHeight - playerRadius };
    if (segmentFraction(from, to, obstacles, playerRadius) < 1
      || segmentFraction(driverSeat(car), from, obstacles) < 1) continue;
    Object.assign(world.player, exit, { swimming: world.location === 'island' && atWaterLevel(exit) });
    world.driving = undefined;
    world.exitBlocked = false;
    return;
  }
  world.exitBlocked = true;
}
