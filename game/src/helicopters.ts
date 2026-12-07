import { createChaseCamera } from './chaseCamera';
import { playerRadius, segmentFraction, supportHeight } from './collision';
import type { World } from './game';
import type { Pose } from './map';
import { landingClear, roofAccess, roofSurfaces } from './roofs';
import type { WallBox } from './structures';
import { atWaterLevel } from './swim';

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
  return [-1, 1].map(sign => ({
    x: seat.x + sign * side * Math.cos(h.yaw), y: h.y,
    z: seat.z - sign * side * Math.sin(h.yaw), yaw: h.yaw + sign * Math.PI / 2,
  }));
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

export function availableExit(world: World, h: Helicopter, obstacles: readonly WallBox[]) {
  for (const exit of helicopterExits(h)) {
    if (Math.max(Math.abs(exit.x), Math.abs(exit.z)) > world.groundSize / 2 - playerRadius) continue;
    exit.y = supportHeight(exit, roofSurfaces, supportHeight(exit, world.surfaces));
    if (Math.abs(exit.y - h.y) > 0.2 || atWaterLevel(exit) || !landingClear(exit, obstacles)) continue;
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
