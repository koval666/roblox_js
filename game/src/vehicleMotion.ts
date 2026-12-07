import { supportHeight } from './collision';
import { localBox, rampHeight, type WallBox } from './structures';
import { syncVehicle, type Vehicle } from './vehicles';

const forwardLimit = 16;
const reverseLimit = 6;
const acceleration = 6;
const braking = 12;
const coasting = 3;
const maxSlipAngle = 0.25;
const gripSpeed = 8;
const slipResponse = 0.2;

function nextSpeed(speed: number, throttle: number, seconds: number) {
  if (!throttle || speed * throttle < 0) {
    const deceleration = throttle ? braking : coasting;
    const magnitude = Math.max(0, Math.abs(speed) - deceleration * seconds);
    return magnitude < 1e-9 ? 0 : Math.sign(speed) * magnitude;
  }
  return Math.max(-reverseLimit, Math.min(forwardLimit, speed + throttle * acceleration * seconds));
}

// Проекции прямоугольников должны перекрываться на обеих осях каждого из них.
function separated(a: WallBox, b: WallBox) {
  const x = b.x - a.x;
  const z = b.z - a.z;
  const cos = Math.cos(a.yaw);
  const sin = Math.sin(a.yaw);
  const c = Math.abs(Math.cos(b.yaw - a.yaw));
  const s = Math.abs(Math.sin(b.yaw - a.yaw));
  return Math.abs(x * cos - z * sin) >= (a.width + c * b.width + s * b.depth) / 2
    || Math.abs(x * sin + z * cos) >= (a.depth + s * b.width + c * b.depth) / 2;
}

function isFree(body: WallBox, own: WallBox, walls: readonly WallBox[], groundSize: number) {
  const cos = Math.abs(Math.cos(body.yaw));
  const sin = Math.abs(Math.sin(body.yaw));
  if (2 * Math.abs(body.x) + body.width * cos + body.depth * sin > groundSize
    || 2 * Math.abs(body.z) + body.depth * cos + body.width * sin > groundSize) return false;
  for (const wall of walls) {
    if (wall === own || wall.surface === 'slope' || wall.y >= body.y + body.height) continue;
    if (wall.surface === 'ramp' && rampHeight(body, wall) <= body.y + 0.2) continue;
    // Низкие бордюры и пол под машиной проезжаем, перекрытия над дорогой проверяем по высоте.
    if (wall.y + wall.height <= body.y + (wall.surface ? 0.2 : 0)) continue;
    if (!separated(body, wall) && !separated(wall, body)) return false;
  }
  return true;
}

export function advanceVehicle(
  car: Vehicle, moveX: number, moveZ: number, seconds: number,
  walls: readonly WallBox[], surfaces: readonly WallBox[], groundSize: number,
  canDrive?: (body: WallBox) => boolean,
): void {
  // На предельной скорости шаг короче 14 см, меньше ступени supportHeight даже на склоне 1:1.
  const count = Math.max(1, Math.ceil(seconds * 120));
  const dt = seconds / count;
  const next = { ...car.collider };
  for (let i = 0; i < count; i++) {
    const speed = nextSpeed(car.speed, moveZ, dt);
    const distance = (car.speed + speed) * dt / 2;
    car.speed = speed;
    // На старте тяга срывает заднюю ось. С ростом скорости сцепление возвращается.
    const ratio = Math.min(1, Math.abs(speed) / gripSpeed);
    const grip = ratio * ratio * (3 - 2 * ratio);
    const target = maxSlipAngle * moveX * Math.abs(moveX) * Math.max(0, moveZ) * (1 - grip);
    const previousSlip = car.slipAngle;
    car.slipAngle = speed > 0 ? target + (previousSlip - target) * Math.exp(-dt / slipResponse) : 0;
    // В заносе отпущенный руль возвращается постепенно, чтобы кузов не обрывал поворот.
    const returnTime = 0.1 * Math.abs(car.slipAngle) / maxSlipAngle;
    car.steering = !moveX && returnTime ? car.steering * Math.exp(-dt / returnTime)
      : moveX * 0.55 / (1 + Math.abs(speed) / 10);
    if (!distance) break;
    // Центр смещается наружу. Доворачиваем кузов так, чтобы передняя ось сохранила дугу.
    const slip = (previousSlip + car.slipAngle) / 2;
    const turn = distance * (Math.tan(car.steering) + 2 * Math.sin(slip)) / car.model.wheelbase;
    const heading = car.yaw + turn / 2 - slip;
    next.x = car.x + Math.sin(heading) * distance;
    next.z = car.z + Math.cos(heading) * distance;
    next.yaw = car.yaw + turn;
    next.y = car.y;
    next.y = supportHeight(next, surfaces);
    if ((canDrive && !canDrive(next)) || !isFree(next, car.collider, walls, groundSize)) {
      car.speed = 0;
      car.slipAngle = 0;
      break;
    }
    car.x = next.x;
    car.y = next.y;
    car.z = next.z;
    car.yaw = next.yaw;
    car.wheelAngle += distance / car.model.wheelRadius;
  }
  syncVehicle(car);
}

export function recoverVehicle(
  car: Vehicle, walls: readonly WallBox[], surfaces: readonly WallBox[], groundSize: number,
  canDrive?: (body: WallBox) => boolean,
): boolean {
  const { width, height, depth } = car.model;
  const box = localBox(car.spawn);
  // Сначала ищем на том же ряду парковки, затем на соседних.
  for (const row of [0, 1, -1, 2, -2]) {
    for (const slot of [0, 1, -1, 2, -2]) {
      const spot = box(row * (width + 1.5), 0, slot * (depth + 0.5), width, height, depth);
      // При переносе на склон нет предыдущего шага, с которого можно было бы подняться.
      spot.y = supportHeight({ ...spot, y: Infinity }, surfaces);
      if (Math.abs(spot.y - car.spawn.y) > 0.2) continue;
      if ((canDrive && !canDrive(spot)) || !isFree(spot, car.collider, walls, groundSize)) continue;
      const { x, y, z, yaw } = spot;
      Object.assign(car, { x, y, z, yaw, speed: 0, steering: 0, slipAngle: 0, wheelAngle: 0 });
      syncVehicle(car);
      return true;
    }
  }
  return false;
}
