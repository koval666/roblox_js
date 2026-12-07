import { createChaseCamera } from './chaseCamera';
import { supportHeight } from './collision';
import type { World } from './game';
import { availableExit, pilotSeat, syncHelicopter, type Helicopter } from './helicopters';
import { islandBounds } from './island';
import { landingClear, roofAccess, roofSurfaces } from './roofs';
import { localBox, slopeRun, type WallBox } from './structures';
import { canDriveOnIsland } from './swim';
import { separated } from './vehicleMotion';

const speedLimit = 20;
const climbRate = 7;
const turnRate = Math.PI / 2;
const rotorRadius = 4.55; // С запасом на хвостовое оперение.
const rotorHeight = 3.05;

function nearby(world: World, h: Helicopter, seconds: number) {
  const reach = rotorRadius + speedLimit * seconds;
  return world.walls.filter(wall => {
    const radius = reach + (wall.width + wall.depth) / 2;
    return wall !== h.collider && Math.abs(wall.x - h.x) <= radius && Math.abs(wall.z - h.z) <= radius;
  });
}

// Свободный интервал для полозьев между препятствиями снизу и сверху.
// Если в него не помещаемся, сначала останавливаем горизонтальное движение.
function limits(world: World, h: Helicopter, body: WallBox, walls: readonly WallBox[]) {
  let floor = 0;
  let ceiling = Math.min(100, world.groundSize / 2 - rotorHeight);
  if (Math.max(Math.abs(body.x), Math.abs(body.z)) + rotorRadius > world.groundSize / 2) return;
  const { min, max } = islandBounds;
  if (body.x < min.x + rotorRadius || body.x > max.x - rotorRadius
    || body.z < min.z + rotorRadius || body.z > max.z - rotorRadius) return;
  for (const other of world.helicopters) {
    if (other === h || Math.hypot(other.x - body.x, other.z - body.z) >= 2 * rotorRadius) continue;
    if (other.y >= body.y + rotorHeight) ceiling = Math.min(ceiling, other.y - rotorHeight);
    else floor = Math.max(floor, other.y + rotorHeight);
  }
  for (const wall of walls) {
    if (wall.y + wall.height <= floor || wall.y >= ceiling + rotorHeight) continue;
    const dx = body.x - wall.x;
    const dz = body.z - wall.z;
    const cos = Math.cos(wall.yaw);
    const sin = Math.sin(wall.yaw);
    const x = Math.abs(dx * cos - dz * sin) - wall.width / 2;
    const z = dx * sin + dz * cos;
    const edge = Math.abs(z) - wall.depth / 2;
    if (Math.hypot(Math.max(0, x), Math.max(0, edge)) >= rotorRadius) continue;
    const underBody = !separated(body, wall) && !separated(wall, body);
    let top = wall.y + wall.height;
    if (wall.surface === 'ramp' || wall.surface === 'slope') {
      // Учитываем верхнюю точку ската под проекцией корпуса.
      const c = Math.abs(Math.cos(body.yaw - wall.yaw));
      const s = Math.abs(Math.sin(body.yaw - wall.yaw));
      const rx = (c * body.width + s * body.depth) / 2;
      const rz = (s * body.width + c * body.depth) / 2;
      const ratio = wall.surface === 'ramp' ? 0.5 + (z + rz) / wall.depth
        : Math.min(rx - x, rz - edge) / slopeRun(wall);
      top = wall.y + wall.height * Math.max(0, Math.min(1, ratio));
    }
    if (wall.y >= body.y + rotorHeight) ceiling = Math.min(ceiling, wall.y - rotorHeight);
    else floor = Math.max(floor, top - (underBody ? 0 : 1.45));
  }
  if (body.y >= floor && body.y <= ceiling) return { floor, ceiling };
}

function canLand(world: World, h: Helicopter, body: WallBox, walls: readonly WallBox[]) {
  // Разрешены суша и только те крыши, с которых можно спуститься по лестнице.
  const roof = roofAccess.find(access => access.top === body.y);
  if (!roof && (body.y > 0.2 || !canDriveOnIsland(body))) return false;
  const box = localBox(body);
  for (const x of [-body.width / 2, body.width / 2]) {
    for (const z of [-body.depth / 2, body.depth / 2]) {
      const point = box(x, 0, z, 0, 0, 0);
      if (supportHeight(point, roof ? roofSurfaces : world.surfaces) !== body.y) return false;
    }
  }
  if (roofAccess.some(({ landing, foot }) => !landingClear(landing, [body]) || !landingClear(foot, [body]))) return false;
  return !!availableExit(world, { ...h, ...body }, walls);
}

function approach(value: number, target: number, change: number) {
  return Math.max(value - change, Math.min(value + change, target));
}

export function fly(world: World, moveX: number, moveZ: number, lift: number, seconds: number) {
  const h = world.piloting;
  if (!h) return;
  const count = Math.max(1, Math.ceil(seconds * 120));
  const dt = seconds / count;
  const walls = nearby(world, h, seconds);
  const body = { ...h.collider };
  for (let i = 0; i < count; i++) {
    h.rotorAngle = (h.rotorAngle + dt * 21) % (2 * Math.PI);
    if (!h.airborne && lift <= 0) continue;
    const turn = turnRate * moveX * dt;
    const speed = approach(h.speed, moveZ * speedLimit, 16 * dt);
    const distance = (h.speed + speed) * dt / 2;
    body.yaw = h.yaw + turn;
    body.x = h.x + distance * Math.sin(h.yaw + turn / 2);
    body.z = h.z + distance * Math.cos(h.yaw + turn / 2);
    let gap = limits(world, h, body, walls);
    if (!gap) {
      h.speed = 0;
      body.x = h.x;
      body.z = h.z;
      body.yaw = h.yaw;
      gap = limits(world, h, body, walls);
      if (!gap) break;
    } else {
      h.speed = speed;
    }
    const vy = approach(h.verticalSpeed, lift * climbRate, 14 * dt);
    const y = h.y + (h.verticalSpeed + vy) * dt / 2;
    // Без полной опоры зависаем чуть выше воды, края крыши или занятого места.
    const blocked = y <= gap.floor + 0.25 && y <= h.y
      && !canLand(world, h, { ...body, y: gap.floor }, walls);
    const minimum = blocked ? Math.min(h.y, gap.floor + 0.25) : gap.floor;
    body.y = Math.max(minimum, Math.min(y, gap.ceiling));
    h.verticalSpeed = body.y === y ? vy : 0;
    h.airborne = body.y > gap.floor || blocked;
    if (!h.airborne) h.speed = h.verticalSpeed = 0;
    else world.exitBlocked = false;
    h.x = body.x;
    h.y = body.y;
    h.z = body.z;
    h.yaw = body.yaw;
  }
  syncHelicopter(h);
  Object.assign(world.player, pilotSeat(h), { grounded: !h.airborne });
}

export function recoverFlight(world: World) {
  const h = world.piloting;
  if (!h) return false;
  const walls = world.walls.filter(wall => wall !== h.collider);
  const alternatives = roofAccess.filter(({ pad }) => pad.x !== h.spawn.x || pad.z !== h.spawn.z)
    .map(({ pad, top }) => ({ x: pad.x, y: top, z: pad.z, yaw: h.spawn.yaw }));
  for (const pose of [h.spawn, ...alternatives]) {
    const body = { ...h.collider, ...pose };
    if (!limits(world, h, body, walls) || !canLand(world, h, body, walls)) continue;
    Object.assign(h, pose, { airborne: false, speed: 0, verticalSpeed: 0, rotorAngle: 0 });
    syncHelicopter(h);
    Object.assign(world.player, pilotSeat(h), { grounded: true, verticalSpeed: 0 });
    world.yaw = h.yaw;
    world.chaseCamera = createChaseCamera();
    world.pitch = 0.32;
    world.exitBlocked = false;
    return true;
  }
  return false;
}

export function resetFlight(world: World) {
  if (world.piloting?.airborne) recoverFlight(world);
  world.piloting = undefined;
}
