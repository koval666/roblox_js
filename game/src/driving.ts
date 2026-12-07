import { playerHeight, playerRadius, segmentFraction, supportHeight } from './collision';
import { driverSeat, exitPoints, type Vehicle } from './vehicles';
import type { World } from './game';
import { advanceVehicle, recoverVehicle } from './vehicleMotion';

export function recoverCar(world: World) {
  const car = world.driving;
  if (!car || !recoverVehicle(car, world.walls, world.surfaces, world.groundSize)) return false;
  Object.assign(world.player, driverSeat(car));
  world.yaw = car.yaw;
  world.pitch = 0.32;
  world.exitBlocked = false;
  return true;
}

export function drive(world: World, steer: number, throttle: number, seconds: number) {
  const car = world.driving;
  if (!car) return;
  const yaw = car.yaw;
  advanceVehicle(car, steer, throttle, seconds, world.walls, world.surfaces, world.groundSize);
  Object.assign(world.player, driverSeat(car));
  world.yaw += car.yaw - yaw;
  if (car.speed !== 0) world.exitBlocked = false;
}

export function enterCar(world: World, car: Vehicle) {
  if (world.driving || world.player.rest) return;
  world.driving = car;
  world.yaw = car.yaw;
  world.pitch = 0.32;
  Object.assign(world.player, driverSeat(car), { walkDistance: 0 });
}

export function leaveCar(world: World) {
  const car = world.driving;
  if (!car || Math.abs(car.speed) > 0.01) return;
  car.speed = 0;
  for (const exit of exitPoints(car)) {
    exit.y = supportHeight({ ...exit, y: car.y + 1 }, world.surfaces);
    if (Math.abs(exit.y - car.y) > 0.65 || Math.max(Math.abs(exit.x), Math.abs(exit.z)) > world.groundSize / 2 - playerRadius) continue;
    // Перекрытие над выходом должно оставлять место для стоящего игрока.
    const obstacles = world.walls.filter(wall => wall !== car.collider && wall.surface !== 'slope'
      && (!wall.surface || wall.y + wall.height > exit.y + 0.02));
    const from = { ...exit, y: exit.y + playerRadius };
    const to = { ...exit, y: exit.y + playerHeight - playerRadius };
    if (segmentFraction(from, to, obstacles, playerRadius) < 1
      || segmentFraction(driverSeat(car), from, obstacles) < 1) continue;
    Object.assign(world.player, exit);
    world.driving = undefined;
    world.exitBlocked = false;
    return;
  }
  world.exitBlocked = true;
}
