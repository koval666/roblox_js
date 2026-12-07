import { walk } from './collision';
import { loadMap } from './map';
import { findInteraction } from './interaction';
import { createDoor, toggleDoor, updateDoor } from './doors';
import { houseCeiling, houseFloor, houseLevels, houseWalls, type WallBox } from './structures';

const initialPitch = 0.22;

export function createWorld() {
  const map = loadMap();
  const walls = map.objects.flatMap((object): WallBox[] => {
    if (object.type !== 'house') {
      return [{ ...object, surface: object.type === 'slope' ? 'slope' : 'flat' }];
    }
    const { slabs, steps, rails } = houseLevels(object);
    return [...houseWalls(object), houseFloor(object), houseCeiling(object), ...slabs, ...steps, ...rails];
  });
  const doors = map.objects.flatMap(object => object.type === 'house' ? [createDoor(object)] : []);
  walls.push(...doors.map(door => door.collider));
  return {
    map,
    doors,
    walls,
    surfaces: walls.filter(wall => wall.surface),
    groundSize: 120,
    player: { ...map.spawn, walkDistance: 0 },
    yaw: map.spawn.yaw,
    pitch: initialPitch,
  };
}

export type World = ReturnType<typeof createWorld>;

export function resetPlayer(world: World) {
  Object.assign(world.player, world.map.spawn, { walkDistance: 0 });
  world.yaw = world.map.spawn.yaw;
  world.pitch = initialPitch;
}

function outside(world: World) {
  const { x, y, z } = world.player;
  return !Number.isFinite(x + y + z) || y < -0.1 || Math.max(Math.abs(x), y, Math.abs(z)) > world.groundSize / 2;
}

export function currentTarget(world: World) {
  return findInteraction({ ...world.player, yaw: world.yaw }, world.doors, world.walls);
}

export interface Actions {
  moveX: number;
  moveZ: number;
  look: number;
  tilt: number;
  interactions: number;
}

export function step(world: World, actions: Actions, seconds: number) {
  if (outside(world)) return resetPlayer(world);
  const { player } = world;
  world.yaw += actions.look;
  for (let i = 0; i < actions.interactions; i++) {
    const door = currentTarget(world);
    if (door) toggleDoor(door, player);
  }
  for (const door of world.doors) updateDoor(door, player, seconds);
  // На нижнем пределе камера остаётся над землёй, на верхнем виден горизонтальный курс.
  world.pitch = Math.max(-0.08, Math.min(1.25, world.pitch + actions.tilt));
  const cos = Math.cos(world.yaw);
  const sin = Math.sin(world.yaw);
  const distance = 4 * seconds;
  const dx = distance * (actions.moveX * cos + actions.moveZ * sin);
  const dz = distance * (actions.moveZ * cos - actions.moveX * sin);
  const { x, y, z } = walk(player, dx, dz, world.walls, world.surfaces);
  const walked = Math.hypot(x - player.x, z - player.z);
  player.walkDistance = walked > 1e-6 ? player.walkDistance + walked : 0;
  if (player.walkDistance) player.yaw = Math.atan2(x - player.x, z - player.z);
  player.x = x;
  player.y = y;
  player.z = z;
  if (outside(world)) resetPlayer(world);
}
