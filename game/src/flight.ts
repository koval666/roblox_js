import { createChaseCamera } from './chaseCamera';
import type { World } from './game';
import { availableExit, pilotSeat, skid, supported, syncHelicopter, type Helicopter } from './helicopters';
import { islandBounds } from './island';
import { landingClear, roofAccess } from './roofs';
import { slide, slideSpeed } from './slide';
import { slopeRun, type WallBox } from './structures';
import { separated } from './vehicleMotion';

const speedLimit = 20;
const acceleration = 16;
const climbRate = 7;
const turnRate = Math.PI / 2;
const rotorRadius = 4.55; // С запасом на хвостовое оперение.
const rotorHeight = 3.05;
const tailClearance = 1.45;
const epsilon = 1e-8; // Погрешность проекции при точном касании повёрнутой стены.

function nearby(world: World, h: Helicopter, seconds: number) {
  const reach = rotorRadius + speedLimit * seconds;
  return world.walls.filter(wall => {
    const radius = reach + (wall.width + wall.depth) / 2;
    return wall !== h.collider && Math.abs(wall.x - h.x) <= radius && Math.abs(wall.z - h.z) <= radius;
  });
}

type Clearance = { floor: number; ceiling: number } | { nx: number; nz: number };

function normal(x: number, z: number) {
  const length = Math.hypot(x, z) || 1;
  return { nx: x / length, nz: z / length };
}

// Свободный интервал для полозьев или нормаль препятствия, преградившего путь.
function limits(world: World, h: Helicopter, body: WallBox, walls: readonly WallBox[]): Clearance {
  let floor = 0;
  let ceiling = Math.min(100, world.groundSize / 2 - rotorHeight);
  const half = world.groundSize / 2;
  const { min, max } = islandBounds;
  if (body.x < Math.max(-half, min.x) + rotorRadius) return { nx: 1, nz: 0 };
  if (body.x > Math.min(half, max.x) - rotorRadius) return { nx: -1, nz: 0 };
  if (body.z < Math.max(-half, min.z) + rotorRadius) return { nx: 0, nz: 1 };
  if (body.z > Math.min(half, max.z) - rotorRadius) return { nx: 0, nz: -1 };
  for (const other of world.helicopters) {
    if (other === h || Math.hypot(other.x - body.x, other.z - body.z) >= 2 * rotorRadius - epsilon) continue;
    if (other.y >= body.y + rotorHeight) ceiling = Math.min(ceiling, other.y - rotorHeight);
    else floor = Math.max(floor, other.y + rotorHeight);
    if (body.y < floor) return normal(h.x - other.x, h.z - other.z);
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
    if (Math.hypot(Math.max(0, x), Math.max(0, edge)) >= rotorRadius - epsilon) continue;
    const underBody = !separated(body, wall) && !separated(wall, body);
    let top = wall.y + wall.height;
    if (wall.surface === 'ramp' || wall.surface === 'slope') {
      // Край винта или хвост может задеть скат раньше корпуса.
      const c = Math.abs(Math.cos(body.yaw - wall.yaw));
      const s = Math.abs(Math.sin(body.yaw - wall.yaw));
      const rx = (c * body.width + s * body.depth) / 2;
      const rz = (s * body.width + c * body.depth) / 2;
      const heightAt = (width: number, depth: number) => {
        const ratio = wall.surface === 'ramp' ? 0.5 + (z + depth) / wall.depth
          : Math.min(width - x, depth - edge) / slopeRun(wall);
        return wall.y + wall.height * Math.max(0, Math.min(1, ratio));
      };
      const outer = heightAt(rotorRadius, rotorRadius);
      top = underBody ? Math.max(heightAt(rx, rz), outer - tailClearance) : outer;
    }
    if (wall.y >= body.y + rotorHeight) ceiling = Math.min(ceiling, wall.y - rotorHeight);
    else floor = Math.max(floor, top - (underBody ? 0 : tailClearance));
    if (body.y < floor) {
      // От ближайшей точки стены к центру винта в начале шага.
      // У торца касательная меняется по мере огибания угла.
      const u = (h.x - wall.x) * cos - (h.z - wall.z) * sin;
      const v = (h.x - wall.x) * sin + (h.z - wall.z) * cos;
      const a = Math.sign(u) * Math.max(0, Math.abs(u) - wall.width / 2);
      const b = Math.sign(v) * Math.max(0, Math.abs(v) - wall.depth / 2);
      return normal(a * cos + b * sin, b * cos - a * sin);
    }
  }
  return body.y >= floor && body.y <= ceiling ? { floor, ceiling } : { nx: 0, nz: 0 };
}

function canLand(world: World, h: Helicopter, body: WallBox, walls: readonly WallBox[]) {
  if (!supported({ ...body, width: 2 * skid.offset + skid.width, depth: skid.length }, walls)) return false;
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
    let speed = approach(h.speed, moveZ * speedLimit, acceleration * dt);
    const distance = (h.speed + speed) * dt / 2;
    body.yaw = h.yaw + turn;
    body.x = h.x + distance * Math.sin(h.yaw + turn / 2);
    body.z = h.z + distance * Math.cos(h.yaw + turn / 2);
    let gap = limits(world, h, body, walls);
    if ('nx' in gap) {
      const shift = slide(body.x - h.x, body.z - h.z, gap.nx, gap.nz);
      if (shift) {
        body.x = h.x + shift.x;
        body.z = h.z + shift.z;
        speed = slideSpeed(speed, acceleration, speedLimit, dt, 0.8);
        gap = limits(world, h, body, walls);
      }
    }
    if ('nx' in gap) {
      h.speed = 0;
      body.x = h.x;
      body.z = h.z;
      gap = limits(world, h, body, walls);
      if ('nx' in gap) {
        body.yaw = h.yaw;
        gap = limits(world, h, body, walls);
        if ('nx' in gap) break;
      }
    } else h.speed = speed;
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
    if ('nx' in limits(world, h, body, walls) || !canLand(world, h, body, walls)) continue;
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
