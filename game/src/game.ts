import { playerHeight, playerRadius, segmentFraction, supportHeight, walk } from './collision';
import { createRestPlaces, startRest, endRest, type RestPlace } from './rest';
import { carryNames, createCarrySet, toggleCarry, type CarryItem } from './carry';
import { createCabinets, toggleCabinet, updateCabinets } from './cabinets';
import { createFurnishings } from './furnishings';
import { loadMap, type GameMap } from './map';
import { islandSpawn, islandWalls, isletHome } from './island';
import { terrainSlopes, terrainWalls } from './terrain';
import { garageParts, homePartitions, residentialHomes } from './homes';
import { plots } from './roads';
import { parkSeats, parkWalls } from './park';
import { blockWalls, cafeSeats } from './blocks';
import { outdoorSeats, outdoorWalls } from './outdoors';
import { stopSeats, stopWalls } from './stops';
import { createPrisonDoors, prisonSeats, prisonWalls } from './prison';
import { attic, atticDestinationClear, atticEntry, atticExit, bunkClimb, onUpperBunk, policeCellWalls, useAtticPassage } from './attic';
import { bunkerWalls, createBunker, updateBunker } from './bunker';
import { cemeteryCoffin, cemeteryExit, cemeteryLanding, cemeteryWalls, entersCemetery } from './cemetery';
import { createPlaneDoor, createPlaneGalley, planeSeats } from './plane';
import { createPublicDoors } from './publicDoors';
import { publicInteriorWalls } from './publicRooms';
import { createPublicFurniture } from './publicFurniture';
import { junctionWalls } from './junctions';
import { ladders, landingClear, roofWalls } from './roofs';
import { advanceRide, stations, usePassage, type MetroState } from './metro';
import { entranceWalls } from './metroEntrances';
import { findInteraction } from './interaction';
import { createDoor, toggleDoor, updateDoor } from './doors';
import { createVehicles, type Vehicle } from './vehicles';
import { walkingObstacles } from './carSteps';
import { drive, enterCar, leaveCar } from './driving';
import { createChaseCamera, followVehicle } from './chaseCamera';
import { createHelicopters, enterHelicopter, helicopterTarget, leaveHelicopter, type Helicopter } from './helicopters';
import { fly, resetFlight } from './flight';
import { parkVehicle } from './vehicleMotion';
import { walkAndSwim, walkSpeed } from './swim';
import { houseCeiling, houseFloor, houseLevels, houseWalls, localBox, type WallBox } from './structures';

const initialPitch = 0.22;
const jumpSpeed = 6.6;

export function createWorld(location: 'street' | 'island' = 'street') {
  const island = location === 'island';
  const map: GameMap = island
    ? { spawn: { ...islandSpawn }, objects: [...terrainSlopes, ...residentialHomes([...plots, isletHome])] }
    : loadMap();
  const walls = map.objects.flatMap((object): WallBox[] => {
    if (object.type !== 'house') {
      return [{ ...object, surface: object.type === 'slope' ? 'slope' : 'flat' }];
    }
    const { slabs, steps, rails } = houseLevels(object);
    return [...houseWalls(object), ...homePartitions(object), ...garageParts(object),
      houseFloor(object), houseCeiling(object), ...slabs, ...steps, ...rails];
  });
  if (island) walls.push(...islandWalls, ...terrainWalls, ...parkWalls, ...blockWalls,
    ...publicInteriorWalls, ...junctionWalls, ...outdoorWalls, ...stopWalls);
  if (island) walls.push(...roofWalls, ...entranceWalls, ...prisonWalls, ...policeCellWalls, ...cemeteryWalls);
  const bunker = island ? createBunker() : undefined;
  if (bunker) walls.push(...bunkerWalls, bunker.panel);
  const houses = map.objects.filter(object => object.type === 'house');
  const doors = houses.map(createDoor);
  if (island) doors.push(...createPublicDoors(), createPlaneDoor(), ...createPrisonDoors());
  const vehicles = createVehicles(location);
  const helicopters = island ? createHelicopters() : [];
  walls.push(...helicopters.map(h => h.collider));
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
  if (island) tables.push(createPlaneGalley());
  const cabinets = houses.filter(h => h.id === 'mint').flatMap(createCabinets);
  walls.push(...[...doors, ...places, ...cabinets, ...vehicles].map(item => item.collider), ...tables.map(set => set.table));
  const furnished = houses.filter(house => house.layout).map(createFurnishings);
  const publicFurnished = island ? createPublicFurniture() : [];
  for (const home of [...furnished, ...publicFurnished]) {
    places.push(...home.places);
    tables.push(...home.tables);
    cabinets.push(...home.cabinets);
    walls.push(...home.colliders);
  }
  const fixedSeats = island ? [...parkSeats, ...cafeSeats, ...outdoorSeats, ...planeSeats, ...stopSeats, ...prisonSeats] : [];
  return {
    location,
    map,
    doors,
    switches,
    places, tables, cabinets, vehicles, furnished, publicFurnished,
    driving: undefined as Vehicle | undefined,
    helicopters, piloting: undefined as Helicopter | undefined,
    chaseCamera: createChaseCamera(),
    carExitRequested: false,
    exitBlocked: false,
    metro: {} as MetroState,
    attic: false,
    bunker,
    cemetery: false,
    targets: [...doors, ...switches, ...places, ...fixedSeats, ...vehicles, ...helicopters.map(helicopterTarget), ...(island ? ladders : []),
      ...(island ? [...stations.map(station => station.down), bunkClimb] : []),
      ...tables.flatMap(t => t.items), ...cabinets.flatMap(c => c.targets)],
    walls,
    surfaces: walls.filter(wall => wall.surface),
    groundSize: island ? 1000 : 120,
    resets: 0,
    player: {
      ...map.spawn, walkDistance: 0, verticalSpeed: 0, grounded: true, swimming: false,
      rest: undefined as RestPlace | undefined, held: undefined as CarryItem | undefined,
    },
    yaw: map.spawn.yaw,
    pitch: initialPitch,
  };
}

export type World = ReturnType<typeof createWorld>;

function safeSpawn(world: World) {
  const { spawn } = world.map;
  // Машины можно оставить прямо на старте. Ищем место рядом, не сдвигая их.
  const obstacles = world.walls.filter(wall => !wall.surface);
  for (let distance = 0; distance < world.groundSize; distance += playerRadius) {
    for (const offset of [distance, -distance]) {
      const x = spawn.x + offset;
      if (Math.abs(x) > world.groundSize / 2 - playerRadius) continue;
      const y = distance ? supportHeight({ ...spawn, x }, world.surfaces) : spawn.y;
      const from = { x, y: y + playerRadius, z: spawn.z };
      const to = { x, y: y + playerHeight - playerRadius, z: spawn.z };
      if (segmentFraction(from, to, obstacles, playerRadius) === 1) return { ...spawn, x, y };
    }
  }
  return spawn;
}

export function resetPlayer(world: World) {
  world.resets++;
  world.metro = {};
  world.attic = false;
  world.cemetery = false;
  if (world.driving) parkVehicle(world.driving, world.surfaces);
  world.driving = undefined;
  world.carExitRequested = false;
  resetFlight(world);
  world.exitBlocked = false;
  Object.assign(world.player, safeSpawn(world), {
    walkDistance: 0, verticalSpeed: 0, grounded: true, swimming: false, rest: undefined, held: undefined,
  });
  world.yaw = world.map.spawn.yaw;
  world.pitch = initialPitch;
}

function outside(world: World) {
  const { x, y, z } = world.player;
  const floor = world.metro.station?.y ?? (world.attic ? attic.y : world.cemetery ? cemeteryCoffin.y : 0);
  return !Number.isFinite(x + y + z) || y < floor - 0.1
    || Math.max(Math.abs(x), y, Math.abs(z)) > world.groundSize / 2;
}

export function currentTarget(world: World) {
  if (world.piloting) return world.piloting;
  if (world.driving) return world.driving;
  if (world.metro.ride) return;
  if (world.player.rest) return world.player.rest;
  const player = { ...world.player, yaw: world.yaw };
  if (world.attic) return player.grounded ? findInteraction(player, [atticExit], attic.walls) : undefined;
  if (world.cemetery) return player.grounded ? findInteraction(player, [cemeteryExit], cemeteryCoffin.walls) : undefined;
  const station = world.metro.station;
  if (station) {
    if (!world.player.grounded) return;
    // На самом марше игрок уже прошёл точку действия у нижней ступени.
    if (world.player.z <= station.up.z && Math.abs(world.player.x - station.x) < 1.55) return station.up;
    return findInteraction(player, [...station.seats, station.up], station.walls);
  }
  const targets = world.location === 'island' && onUpperBunk(player) ? [atticEntry] : world.targets;
  const target = findInteraction(player, targets, world.walls);
  if ((!player.grounded || player.swimming)
    && (target?.kind === 'vehicle' || target?.kind === 'chair' || target?.kind === 'bed'
      || target?.kind === 'ladder' || target?.kind === 'metro' || target?.kind === 'attic' || target?.kind === 'helicopter')) return;
  return target?.kind === 'helicopter' ? target.helicopter : target;
}

export function actionLabel(target: NonNullable<ReturnType<typeof currentTarget>>, world: World) {
  const { player } = world;
  if (player.rest) return 'Встать';
  switch (target.kind) {
    case 'attic': return atticDestinationClear(world, target) ? target.label : 'Выход перекрыт';
    case 'cemetery': return cemeteryLanding(world) ? target.label : 'Выход перекрыт';
    case 'metro':
      if (!world.metro.station) return 'Спуститься в метро';
      return world.metro.station.exits.some(at => landingClear(at, world.walls)) ? 'На улицу' : 'Выход перекрыт';
    case 'ladder':
      if (!landingClear(target.destination, world.walls)) return 'Выход перекрыт';
      return target.destination.y ? 'На крышу' : 'Спуститься';
    case 'door': return target.isOpen ? 'Закрыть дверь' : 'Открыть дверь';
    case 'helicopter':
      if (!world.piloting) return 'За штурвал';
      if (target.airborne) return 'Сначала приземлитесь';
      return world.exitBlocked ? 'Выход перекрыт' : 'Выйти';
    case 'vehicle':
      if (!world.driving) return 'За руль';
      if (world.carExitRequested) return target.airborne ? 'Ждём посадки…' : 'Торможение…';
      if (target.airborne || target.speed !== 0) return 'Удерживайте, чтобы выйти';
      return world.exitBlocked ? 'Выход перекрыт' : 'Выйти';
    case 'switch': return target.on ? 'Выключить свет' : 'Включить свет';
    case 'chair': return 'Сесть';
    case 'bed': return 'Лечь';
    case 'cupboard': return target.isOpen ? 'Закрыть шкаф' : 'Открыть шкаф';
    case 'drawer': return target.isOpen ? 'Задвинуть ящик' : 'Выдвинуть ящик';
    case 'book':
    case 'mug':
    case 'popcorn': {
      if (player.held && player.held !== target) return 'Сначала верните ' + carryNames[player.held.kind];
      return (player.held ? 'Вернуть ' : 'Взять ') + carryNames[target.kind];
    }
  }
}

export interface Actions {
  moveX: number;
  moveZ: number;
  look: number;
  tilt: number;
  interactions: number;
  jump?: boolean;
  run?: boolean;
  lift?: number;
  handbrake?: boolean;
  exitHeld?: boolean;
}

export function step(world: World, actions: Actions, seconds: number) {
  if (outside(world)) return resetPlayer(world);
  if (world.metro.ride) return advanceRide(world, seconds);
  const { player } = world;
  const previousCar = world.driving;
  const canJump = player.grounded && !player.swimming && !player.rest && !previousCar;
  world.yaw += actions.look;
  for (let i = 0; i < actions.interactions; i++) {
    const target = currentTarget(world);
    if (!target) break;
    switch (target.kind) {
      case 'attic': return useAtticPassage(world, target);
      case 'cemetery': {
        const landing = cemeteryLanding(world);
        if (!landing) return;
        world.cemetery = false;
        Object.assign(player, landing, { walkDistance: 0, verticalSpeed: 0, grounded: true });
        world.yaw = landing.yaw;
        return;
      }
      case 'metro': return usePassage(world, target.stationId);
      case 'ladder':
        if (landingClear(target.destination, world.walls)) {
          Object.assign(player, target.destination, { walkDistance: 0, verticalSpeed: 0 });
          world.yaw = target.destination.yaw;
        }
        return;
      case 'helicopter':
        if (world.piloting) leaveHelicopter(world);
        else enterHelicopter(world, target);
        return;
      case 'vehicle':
        if (world.driving) leaveCar(world);
        else enterCar(world, target);
        break;
      case 'door': toggleDoor(target, player); break;
      case 'switch': target.on = !target.on; break;
      case 'chair':
      case 'bed':
        if (player.rest) {
          if (endRest(player, target, world.metro.station?.walls ?? world.walls)) {
            player.rest = undefined;
            world.metro.arrived = false;
          }
        } else {
          startRest(player, target);
          player.walkDistance = 0;
          player.rest = target;
          if (world.metro.station) world.yaw = target.yaw;
        }
        break;
      case 'cupboard':
      case 'drawer': toggleCabinet(target); break;
      case 'book':
      case 'mug':
      case 'popcorn': toggleCarry(player, target); break;
    }
  }
  for (const door of world.doors) updateDoor(door, player, seconds);
  if (world.bunker) updateBunker(world.bunker, player, seconds);
  updateCabinets(world.cabinets, seconds);
  // Удерживаемое при посадке направление ещё относится к ходьбе, при выходе — к машине.
  if (world.driving !== previousCar) return;
  // На нижнем пределе камера остаётся над землёй, на верхнем виден горизонтальный курс.
  world.pitch = Math.max(-0.08, Math.min(1.25, world.pitch + actions.tilt));
  if (world.piloting || world.driving) {
    if (world.piloting) fly(world, actions.moveX, actions.moveZ, actions.lift ?? 0, seconds);
    else {
      if (!actions.exitHeld) world.carExitRequested = false;
      drive(world, actions.moveX, actions.moveZ, seconds, actions.handbrake);
    }
    followVehicle(world, actions.look !== 0 || actions.tilt !== 0, seconds);
    return;
  }
  if (player.rest) return;
  const cos = Math.cos(world.yaw);
  const sin = Math.sin(world.yaw);
  const moveX = actions.moveX * cos + actions.moveZ * sin;
  const moveZ = actions.moveZ * cos - actions.moveX * sin;
  if (actions.jump && canJump) {
    player.grounded = false;
    player.verticalSpeed = jumpSpeed;
  }
  const speed = actions.run ? 7 : walkSpeed;
  const distance = speed * seconds;
  const area = world.metro.station ?? (world.attic ? attic : world.cemetery ? cemeteryCoffin : undefined);
  const { walls, surfaces } = area ?? walkingObstacles(world, distance);
  const next = !area && world.location === 'island'
    ? walkAndSwim(player, moveX, moveZ, walls, surfaces, seconds, speed)
    : walk(player, distance * moveX, distance * moveZ, walls, surfaces, seconds, area?.y);
  const { x, z } = next;
  const walked = Math.hypot(x - player.x, z - player.z);
  player.walkDistance = walked > 1e-6 ? player.walkDistance + walked : 0;
  if (player.walkDistance) player.yaw = Math.atan2(x - player.x, z - player.z);
  Object.assign(player, next);
  if (!area && world.location === 'island' && entersCemetery(player)) {
    world.cemetery = true;
    player.grounded = false;
  }
  if (outside(world)) resetPlayer(world);
}
