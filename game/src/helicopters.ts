import { createChaseCamera } from './chaseCamera';
import { playerRadius, segmentFraction, supportHeight } from './collision';
import type { World } from './game';
import type { Pose } from './map';
import { landingClear, roofAccess } from './roofs';
import { slopeRun, type WallBox } from './structures';
import { canDriveOnIsland } from './swim';

export interface Helicopter extends Pose {
  readonly id: string;
  readonly kind: 'helicopter';
  readonly color: string;
  readonly spawn: Pose;
  readonly collider: WallBox;
  airborne: boolean;
  speed: number;
  verticalSpeed: number;
  rotorAngle: number;
}

export function createHelicopters(): Helicopter[] {
  return roofAccess.filter(({ pad }) => pad.id !== 'town-police-pad').map(({ pad, top }) => {
    const spawn = { x: pad.x, y: top, z: pad.z, yaw: -Math.PI / 2 };
    return {
      id: pad.id + '-helicopter', kind: 'helicopter', ...spawn, spawn,
      airborne: false, speed: 0, verticalSpeed: 0, rotorAngle: 0,
      color: pad.id === 'town-hospital-pad' ? '#D9473A' : '#E1E9EE',
      collider: { ...spawn, width: 2.15, height: 2.48, depth: 4.8 },
    };
  });
}

export function syncHelicopter({ x, y, z, yaw, collider }: Helicopter) {
  Object.assign(collider, { x, y, z, yaw });
}

export const pilotOffset = 0.72;
export const skid = { offset: 0.89, width: 0.14, length: 4.65 };

export function pilotSeat(h: Helicopter): Pose {
  return {
    x: h.x + pilotOffset * Math.sin(h.yaw), y: h.y + 0.94,
    z: h.z + pilotOffset * Math.cos(h.yaw), yaw: h.yaw,
  };
}

// Луч действия заканчивается внутри открытой кабины, выше покрытия крыши.
export function helicopterTarget(helicopter: Helicopter) {
  return {
    id: helicopter.id, kind: helicopter.kind, collider: helicopter.collider, helicopter,
    get x() { return helicopter.x + pilotOffset * Math.sin(helicopter.yaw); },
    get y() { return helicopter.y + 1.2; },
    get z() { return helicopter.z + pilotOffset * Math.cos(helicopter.yaw); },
  };
}

export function helicopterExits(h: Helicopter): Pose[] {
  const seat = pilotSeat(h);
  const side = h.collider.width / 2 + playerRadius + 0.1;
  const exits = [-1, 1].map(sign => ({
    x: seat.x + sign * side * Math.cos(h.yaw), y: h.y,
    z: seat.z - sign * side * Math.sin(h.yaw), yaw: h.yaw + sign * Math.PI / 2,
  }));
  // На узком мосту по бокам перила. Спереди до кресла остаётся меньше 2,5 м.
  const front = h.collider.depth / 2 + playerRadius + 0.1;
  exits.push({ x: h.x + front * Math.sin(h.yaw), y: h.y, z: h.z + front * Math.cos(h.yaw), yaw: h.yaw });
  return exits;
}

export function enterHelicopter(world: World, h: Helicopter) {
  const { player } = world;
  if (world.piloting || world.driving || player.rest || player.swimming || !player.grounded || h.airborne) return;
  world.piloting = h;
  world.chaseCamera = createChaseCamera();
  world.yaw = h.yaw;
  world.pitch = 0.32;
  world.exitBlocked = false;
  Object.assign(player, pilotSeat(h), { walkDistance: 0, verticalSpeed: 0 });
}

// Весь след должен помещаться на плоскости. Отдельные опоры под углами
// не гарантируют, что между ними нет разрыва. У холма учитываем только вершину.
export function supported(box: WallBox, walls: readonly WallBox[]) {
  if (box.y === 0) return canDriveOnIsland(box);
  return walls.some(wall => {
    if ((wall.surface !== 'flat' && wall.surface !== 'slope') || wall.incline
      || Math.abs(wall.y + wall.height - box.y) > 1e-7) return false;
    const inset = wall.surface === 'slope' ? slopeRun(wall) : 0;
    const dx = box.x - wall.x;
    const dz = box.z - wall.z;
    const cos = Math.cos(wall.yaw);
    const sin = Math.sin(wall.yaw);
    const c = Math.abs(Math.cos(box.yaw - wall.yaw));
    const s = Math.abs(Math.sin(box.yaw - wall.yaw));
    return Math.abs(dx * cos - dz * sin) + (box.width * c + box.depth * s) / 2 <= wall.width / 2 - inset + 1e-7
      && Math.abs(dx * sin + dz * cos) + (box.width * s + box.depth * c) / 2 <= wall.depth / 2 - inset + 1e-7;
  });
}

export function availableExit(world: World, h: Helicopter, obstacles: readonly WallBox[]) {
  for (const exit of helicopterExits(h)) {
    if (Math.max(Math.abs(exit.x), Math.abs(exit.z)) > world.groundSize / 2 - playerRadius) continue;
    exit.y = supportHeight(exit, world.surfaces);
    const feet = { ...exit, width: 2 * playerRadius, depth: 2 * playerRadius, height: 0.02 };
    if (Math.abs(exit.y - h.y) > 0.2 || !supported(feet, obstacles) || !landingClear(exit, obstacles)) continue;
    if (segmentFraction(pilotSeat(h), { ...exit, y: exit.y + 1 }, obstacles, playerRadius) < 1) continue;
    return exit;
  }
}

export function leaveHelicopter(world: World) {
  const h = world.piloting;
  if (!h || h.airborne) return;
  const exit = availableExit(world, h, world.walls.filter(wall => wall !== h.collider));
  world.exitBlocked = !exit;
  if (!exit) return;
  Object.assign(world.player, exit, { grounded: true, verticalSpeed: 0 });
  world.yaw = exit.yaw;
  world.piloting = undefined;
}
