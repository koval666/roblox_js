import { createDoorLeaf, type Door } from './doors';
import type { RestPlace } from './rest';
import { localBox, type WallBox } from './structures';

export const prison = { id: 'outer-prison', x: 61, y: 0, z: -124, yaw: Math.PI / 2 };
export const prisonBox = localBox(prison);

const floorHeight = 0.04;
const wallHeight = 4.65;
const shellDepth = 22.4;
const shellWidth = 28;
const outerThickness = 0.4;
const innerThickness = 0.18;
const doorHeight = 2.95;
const doorWidth = 2.9;
const frontZ = -(shellDepth - outerThickness) / 2;
const backZ = -frontZ;
const sideX = (shellWidth - outerThickness) / 2;
const lobbyEnd = -4.7;
const corridorSide = 2.5;

type Opening = { center: number; width: number; sill: number; height: number; glass?: boolean };
function windowAt(center: number): Opening {
  return { center, width: 3.8, sill: 1.15, height: 1.9, glass: true };
}

// Все стойки, простенки и заполнения окна используют одни границы с коллайдерами.
function partition(at: WallBox, span: number, thickness: number, openings: readonly Opening[]) {
  const box = localBox(at);
  const panels: WallBox[] = [];
  const windows: WallBox[] = [];
  let start = -span / 2;
  for (const { center, width, sill, height, glass } of openings) {
    const left = center - width / 2;
    panels.push(box((start + left) / 2, floorHeight, 0, left - start, wallHeight, thickness));
    if (sill > 0) panels.push(box(center, floorHeight, 0, width, sill, thickness));
    if (glass) windows.push(box(center, floorHeight + sill, 0, width, height, thickness / 2));
    panels.push(box(center, floorHeight + sill + height, 0, width, wallHeight - sill - height, thickness));
    start = center + width / 2;
  }
  panels.push(box((start + span / 2) / 2, floorHeight, 0, span / 2 - start, wallHeight, thickness));
  return { panels, windows };
}

const mainDoorOpening = { center: 0, width: doorWidth, sill: 0, height: doorHeight };
const exterior = [
  partition(prisonBox(0, 0, frontZ, 0, 0, 0), shellWidth, outerThickness,
    [windowAt(-9.7), windowAt(-4.7), mainDoorOpening, windowAt(4.7), windowAt(9.7)]),
  partition(prisonBox(0, 0, backZ, 0, 0, 0), shellWidth, outerThickness,
    [windowAt(-9.7), mainDoorOpening, windowAt(9.7)]),
  ...[-1, 1].map(side => partition({ ...prisonBox(side * sideX, 0, 0, 0, 0, 0), yaw: 0 },
    shellDepth - 2 * outerThickness, outerThickness, [-7.5, -2.3, 3, 8].map(windowAt))),
];

export function createPrisonDoors(): Door[] {
  return [
    createDoorLeaf({ ...prisonBox(0, floorHeight, frontZ, 0, 0, 0), id: `${prison.id}-main` },
      doorWidth, doorHeight, outerThickness, '#75858A', 'storefront'),
    createDoorLeaf({ ...prisonBox(0, floorHeight, backZ, 0, 0, 0), id: `${prison.id}-yard-door` },
      doorWidth, doorHeight, outerThickness, '#789399', 'service'),
  ];
}

// Перегородка между приёмной и крыльями оставляет 5 м для центрального прохода.
const lobbyScreens = [-1, 1].map(side => partition(prisonBox(side * 8.05, 0, lobbyEnd, 0, 0, 0),
  11.1, innerThickness, [windowAt(-2.6), windowAt(2.6)]));

function alongCorridor(side: number, start: number, end: number, openings: readonly Opening[]) {
  const center = (start + end) / 2;
  return partition({ ...prisonBox(side * corridorSide, 0, center, 0, 0, 0), yaw: 0 },
    end - start, innerThickness, openings.map(opening => ({ ...opening, center: opening.center - center })));
}

const officeEntry = -2.0;
const canteenEntry = 5.3;
export const prisonCellEntries = [-2.2, 3.1, 8.45];
const cellPortalWidth = 2.62;
const cellPortalHeight = 2.73;
const grilleWidth = 1.04;
const grilleCenter = (z: number) => z + cellPortalWidth / 2 + grilleWidth / 2 + 0.15;
const cells = alongCorridor(1, lobbyEnd, backZ, prisonCellEntries.flatMap(center => [
  { center, width: cellPortalWidth, sill: 0, height: cellPortalHeight },
  { center: grilleCenter(center), width: grilleWidth, sill: 0.23, height: 2.5 },
]));

const sideRooms = alongCorridor(-1, lobbyEnd, backZ, [officeEntry, canteenEntry].map(center => ({
  center, width: 2.75, sill: 0, height: 2.8,
})));

export const prisonShell = exterior.flatMap(section => section.panels);
export const prisonWindows = [...exterior, ...lobbyScreens].flatMap(section => section.windows);
export const prisonPartitions = [...lobbyScreens.flatMap(section => section.panels), ...cells.panels, ...sideRooms.panels,
  prisonBox(-8.05, floorHeight, 1.6, 11.1, wallHeight, innerThickness),
  ...[0.42, 5.76].map(z => prisonBox(8.05, floorHeight, z, 11.1, wallHeight, innerThickness)),
];

// Решётка находится рядом с проёмом и оставляет вход в каждую камеру свободным.
export const prisonCellGrilles = prisonCellEntries.map(z => prisonBox(corridorSide, floorHeight + 0.23,
  grilleCenter(z), 0.12, 2.5, grilleWidth));
export const prisonCellFrames = prisonCellEntries.flatMap(z => [
  ...[-1, 1].map(side => prisonBox(corridorSide, floorHeight, z + side * (cellPortalWidth / 2 + 0.04),
    0.27, cellPortalHeight, 0.08)),
  prisonBox(corridorSide, floorHeight + cellPortalHeight, z, 0.27, 0.1, cellPortalWidth + 0.16),
]);

export const prisonFloor: WallBox = { ...prisonBox(0, -0.09, 0, shellWidth, 0.13, shellDepth), surface: 'flat' };
export const prisonRoof: WallBox = {
  ...prisonBox(0, floorHeight + wallHeight, 0, shellWidth + 0.5, 0.32, shellDepth + 0.5), surface: 'flat',
};
export const prisonYard: WallBox = { ...prisonBox(0, -0.08, 19.95, 26, 0.12, 17.5), surface: 'flat' };
export const prisonApproach: WallBox = { ...prisonBox(0, -0.02, -18.35, 4.4, 0.06, 14.3), surface: 'flat' };
export const prisonYardPath: WallBox = { ...prisonBox(-14.45, -0.02, 16, 2.9, 0.06, 5.8), surface: 'flat' };
export const prisonFence = [
  prisonBox(-12.9, floorHeight, 13.03, 0.22, 2.4, 3.66),
  prisonBox(-12.9, floorHeight, 23.75, 0.22, 2.4, 9.9),
  prisonBox(12.9, floorHeight, 19.95, 0.22, 2.4, 17.5),
  prisonBox(0, floorHeight, 28.6, 26, 2.4, 0.22),
];

function rest(id: string, kind: RestPlace['kind'], collider: WallBox, surfaceHeight: number, yaw = 0): RestPlace {
  collider.yaw += yaw;
  return { ...collider, id: `${prison.id}-${id}`, kind, y: collider.y + surfaceHeight + 0.2, collider, surfaceHeight };
}

export const prisonReceptionDesk = prisonBox(-6.85, floorHeight, -7.30, 4.7, 1.08, 0.92);
export const prisonOfficeDesk = prisonBox(-9.8, floorHeight, -1.94, 3.3, 0.91, 1.28);
export const prisonOfficeCabinet = prisonBox(-12.65, floorHeight, 0.25, 1.18, 1.70, 1.7);
export const prisonServingCounter = prisonBox(-12.58, floorHeight, 7.15, 1.22, 1.06, 4.9);
export const prisonCanteenTables = [prisonBox(-7.65, floorHeight, 4.45, 2.8, 0.91, 1.15),
  prisonBox(-7.65, floorHeight, 8.65, 2.8, 0.91, 1.15)];
export const prisonYardTables = [-6.2, 6.2].map(x => prisonBox(x, floorHeight, 20.3, 3.15, 0.93, 1.52));
export const prisonCellSinks = prisonCellEntries.map(z => prisonBox(12.65, floorHeight, z + 1.55, 0.65, 1.03, 0.74));
export const prisonPlanters = [-1, 1].map(side => prisonBox(side * 4.98, 0, -12.65, 3.45, 0.32, 1.12));

export const prisonSeats: RestPlace[] = [
  ...[5.6, 7.15, 8.7].map((x, i) => rest(`visitors-chair-${i + 1}`, 'chair',
    prisonBox(x, floorHeight, -8.65, 0.97, 1.18, 0.82), 0.53)),
  rest('office-chair', 'chair', prisonBox(-9.8, floorHeight, -3.48, 1.04, 1.34, 0.91), 0.56),
  ...prisonCellEntries.map((z, i) => rest(`cells-bed-${i + 1}`, 'bed',
    prisonBox(10.83, floorHeight, z - 0.61, 1.47, 0.94, 2.52), 0.58, -Math.PI / 2)),
  ...prisonCanteenTables.flatMap((table, i) => [-1, 1].map((side, j) => rest(`canteen-chair-${i + 1}-${j + 1}`, 'chair',
    localBox(table)(side * 2.08, 0, 0, 1.04, 1.18, 0.88), 0.54, -side * Math.PI / 2))),
  ...prisonYardTables.flatMap((table, i) => [-1, 1].map((side, j) => rest(`yard-bench-${i + 1}-${j + 1}`, 'chair',
    localBox(table)(0, 0, side * 1.64, 3.08, 0.57, 0.54), 0.57, side === 1 ? Math.PI : 0))),
];

export const prisonWalls: WallBox[] = [
  prisonFloor, prisonRoof, prisonYard, prisonApproach, prisonYardPath,
  ...prisonShell, ...prisonPartitions, ...prisonWindows, ...prisonFence, ...prisonCellFrames, ...prisonCellGrilles,
  ...prisonPlanters, prisonReceptionDesk, prisonOfficeDesk, prisonOfficeCabinet,
  prisonServingCounter, ...prisonCanteenTables, ...prisonYardTables, ...prisonCellSinks, ...prisonSeats.map(seat => seat.collider),
];
