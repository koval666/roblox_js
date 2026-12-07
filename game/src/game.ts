import { walk } from './collision';
import { createRestPlaces, startRest, endRest, type RestPlace } from './rest';
import { createCarrySet, toggleCarry, type CarryItem } from './carry';
import { createCabinets, toggleCabinet, updateCabinets } from './cabinets';
import { loadMap } from './map';
import { findInteraction } from './interaction';
import { createDoor, toggleDoor, updateDoor } from './doors';
import { houseCeiling, houseFloor, houseLevels, houseWalls, localBox, type WallBox } from './structures';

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
  const houses = map.objects.filter(object => object.type === 'house');
  const doors = houses.map(createDoor);
  const switches = houses.map(house => {
    const box = localBox(house);
    const z = -house.depth / 2 + house.wallThickness;
    const x = house.doorWidth / 2 + 0.65;
    return {
      id: house.id + '-switch', kind: 'switch' as const, on: false,
      ...box(x, 1.15, z + 0.05, 0.22, 0.3, 0.09),
      lamp: box(x, 2.18, z + 0.17, 0.58, 0.32, 0.32),
    };
  });
  const places = houses.filter(h => h.id === 'peach').flatMap(createRestPlaces);
  const tables = houses.filter(h => h.id === 'peach').map(createCarrySet);
  const cabinets = houses.filter(h => h.id === 'mint').flatMap(createCabinets);
  walls.push(...[...doors, ...places, ...cabinets].map(item => item.collider), ...tables.map(set => set.table));
  return {
    map,
    doors,
    switches,
    places, tables, cabinets,
    targets: [...doors, ...switches, ...places, ...tables.flatMap(t => t.items), ...cabinets.flatMap(c => c.targets)],
    walls,
    surfaces: walls.filter(wall => wall.surface),
    groundSize: 120,
    player: { ...map.spawn, walkDistance: 0, rest: undefined as RestPlace | undefined, held: undefined as CarryItem | undefined },
    yaw: map.spawn.yaw,
    pitch: initialPitch,
  };
}

export type World = ReturnType<typeof createWorld>;

export function resetPlayer(world: World) {
  Object.assign(world.player, world.map.spawn, { walkDistance: 0, rest: undefined, held: undefined });
  world.yaw = world.map.spawn.yaw;
  world.pitch = initialPitch;
}

function outside(world: World) {
  const { x, y, z } = world.player;
  return !Number.isFinite(x + y + z) || y < -0.1 || Math.max(Math.abs(x), y, Math.abs(z)) > world.groundSize / 2;
}

export function currentTarget(world: World) {
  if (world.player.rest) return world.player.rest;
  return findInteraction({ ...world.player, yaw: world.yaw }, world.targets, world.walls);
}

export function actionLabel(target: NonNullable<ReturnType<typeof currentTarget>>, player: World['player']) {
  if (player.rest) return 'Встать';
  switch (target.kind) {
    case 'door': return target.isOpen ? 'Закрыть дверь' : 'Открыть дверь';
    case 'switch': return target.on ? 'Выключить свет' : 'Включить свет';
    case 'chair': return 'Сесть';
    case 'bed': return 'Лечь';
    case 'cupboard': return target.isOpen ? 'Закрыть шкаф' : 'Открыть шкаф';
    case 'drawer': return target.isOpen ? 'Задвинуть ящик' : 'Выдвинуть ящик';
    case 'book':
    case 'mug': {
      if (player.held && player.held !== target) return 'Сначала верните ' + (player.held.kind === 'book' ? 'книгу' : 'кружку');
      return (player.held ? 'Вернуть ' : 'Взять ') + (target.kind === 'book' ? 'книгу' : 'кружку');
    }
  }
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
    const target = currentTarget(world);
    if (!target) break;
    switch (target.kind) {
      case 'door': toggleDoor(target, player); break;
      case 'switch': target.on = !target.on; break;
      case 'chair':
      case 'bed':
        if (player.rest) {
          if (endRest(player, target, world.walls)) player.rest = undefined;
        } else {
          startRest(player, target);
          player.walkDistance = 0;
          player.rest = target;
        }
        break;
      case 'cupboard':
      case 'drawer': toggleCabinet(target); break;
      case 'book':
      case 'mug': toggleCarry(player, target); break;
    }
  }
  for (const door of world.doors) updateDoor(door, player, seconds);
  updateCabinets(world.cabinets, seconds);
  // На нижнем пределе камера остаётся над землёй, на верхнем виден горизонтальный курс.
  world.pitch = Math.max(-0.08, Math.min(1.25, world.pitch + actions.tilt));
  if (player.rest) return;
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
