import type { World } from './game';
import type { Pose } from './map';
import { publicInteriors } from './publicRooms';
import { landingClear } from './roofs';
import { localBox, type WallBox } from './structures';

const cell = publicInteriors.find(({ building }) => building.id === 'town-police')!
  .rooms.find(({ id }) => id === 'town-police-cell-2')!;
const inCell = localBox(cell.bounds);
const bunkX = 0.1;
const bunkZ = cell.bounds.depth / 2 - 1.28;
const bunkTop = 1.2;

export const upperBunk: WallBox = { ...inCell(bunkX, bunkTop - 0.19, bunkZ, 1.55, 0.19, 2.35), surface: 'flat' };
export const lowerBunk: WallBox = { ...inCell(bunkX, 0.26, bunkZ, 1.55, 0.19, 2.35), surface: 'flat' };
export const policeCellWalls = [lowerBunk, upperBunk];
export const cellVent = inCell(bunkX, 2.08, cell.bounds.depth / 2 - 0.13, 1.4, 1, 0.16);
const bunkLanding = inCell(bunkX, bunkTop, bunkZ - 0.45, 0, 0, 0);

// Изолированный интерьер сохраняет плоскую крышу и существующие этажи здания.
const atticOrigin = { x: cell.bounds.x, y: -20, z: cell.bounds.z, yaw: cell.bounds.yaw };
const at = localBox(atticOrigin);
export const atticVent = at(0, 0.5, -6.06, 1.55, 1.52, 0.16);
const atticLanding = at(0, 0, -4.6, 0, 0, 0);

export const atticFloors: WallBox[] = [
  { ...at(0, -0.18, 0, 8.4, 0.18, 6.2), surface: 'flat' },
  { ...at(0, -0.18, -4.58, 2.4, 0.18, 3.04), surface: 'flat' },
];
export const atticTimber = [
  ...[-1, 1].map(side => at(side * 4.1, 0, 0, 0.2, 3.35, 6.2)),
  ...[-1, 1].map(side => at(side * 2.68, 0, -3.02, 3.04, 3.35, 0.16)),
  at(0, 0, 3.02, 8.2, 3.35, 0.16),
  at(0, 3.35, 0, 8.4, 0.22, 6.2),
];
export const atticDuct = [
  ...[-1, 1].map(side => at(side * 1.12, 0, -4.54, 0.16, 2.6, 3.2)),
  at(0, 0, -6.13, 2.4, 2.6, 0.15),
  at(0, 2.6, -4.54, 2.4, 0.18, 3.2),
  at(0, 2.6, -3.02, 2.32, 0.75, 0.16),
];
export const atticDresser = at(1.57, 0, 1.21, 1.58, 0.99, 0.66);
export const atticCrates = [at(-3, 0, 1.82, 1.22, 0.63, 1.05), at(-3.04, 0.63, 1.83, 0.69, 0.55, 0.66)];
export const attic = {
  id: 'town-police-attic', y: atticOrigin.y,
  walls: [...atticFloors, ...atticTimber, ...atticDuct, atticDresser, ...atticCrates],
  surfaces: atticFloors,
};

export const bunkClimb = {
  ...inCell(bunkX - 0.81, 0.94, bunkZ - 0.2, 0, 0, 0),
  id: `${cell.id}-bunk`, kind: 'attic' as const, label: 'Забраться на верхнюю койку', destination: bunkLanding,
};
export const atticEntry = {
  ...cellVent, y: cellVent.y + cellVent.height * 0.5,
  id: `${cell.id}-vent`, kind: 'attic' as const, label: 'Пролезть в вентиляцию', destination: atticLanding,
};
export const atticExit = {
  ...localBox(atticVent)(0, atticVent.height * 0.5, 0.12, 0, 0, 0),
  id: `${attic.id}-vent`, kind: 'attic' as const, label: 'Вернуться в камеру № 2', destination: bunkLanding,
};

type AtticTarget = typeof atticEntry | typeof atticExit | typeof bunkClimb;

export function onUpperBunk(player: Pose) {
  const { x, y, z, yaw, width, depth } = upperBunk;
  const dx = player.x - x;
  const dz = player.z - z;
  return Math.abs(player.y - y - upperBunk.height) < 0.02
    && Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) <= width / 2
    && Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) <= depth / 2;
}

export function atticDestinationClear(world: World, target: AtticTarget) {
  return landingClear(target.destination, target === atticEntry ? attic.walls : world.walls);
}

export function useAtticPassage(world: World, target: AtticTarget) {
  if (!atticDestinationClear(world, target)) return;
  world.attic = target === atticEntry;
  const yaw = target === atticExit ? target.destination.yaw + Math.PI : target.destination.yaw;
  Object.assign(world.player, target.destination, { yaw, walkDistance: 0, verticalSpeed: 0, grounded: true, swimming: false });
  world.yaw = yaw;
  world.pitch = 0.14;
}
