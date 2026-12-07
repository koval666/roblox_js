import type { CarrySet } from './carry';
import { createDoorLeaf } from './doors';
import type { RestPlace } from './rest';
import { localBox, type WallBox } from './structures';

export const blockPlane = { id: 'airport-plane', x: -44, y: 0, z: -115, yaw: Math.PI };
export const planeBox = localBox(blockPlane);

export const cabinFloor = 1.8;
export const cabinSides = { x: 2.72, front: -8.1, back: 9.5, top: 4.22 };
export const boardingDoor = { z: -6.5, width: 2.1, height: cabinSides.top - cabinFloor };
export const boardingFoot = -7.2;
export const galleyStart = 6.48;

const span = (x: number, y: number, from: number, to: number, width: number, height: number) =>
  planeBox(x, y, (from + to) / 2, width, height, to - from);
const flat = (box: WallBox): WallBox => ({ ...box, surface: 'flat' });

const doorFront = boardingDoor.z - boardingDoor.width / 2;
const doorBack = boardingDoor.z + boardingDoor.width / 2;
const sideWidth = 0.19;
const wallX = cabinSides.x - sideWidth / 2;
const wallHeight = cabinSides.top - cabinFloor;
export const planeSideWalls = [
  span(wallX, cabinFloor, cabinSides.front, cabinSides.back, sideWidth, wallHeight),
  span(-wallX, cabinFloor, cabinSides.front, doorFront, sideWidth, wallHeight),
  span(-wallX, cabinFloor, doorBack, cabinSides.back, sideWidth, wallHeight),
];
export const planeFloor = flat(span(0, cabinFloor - 0.22, cabinSides.front, cabinSides.back, 2 * cabinSides.x, 0.22));
export const planeCeiling = span(0, cabinSides.top, cabinSides.front, cabinSides.back, 2 * cabinSides.x, 0.17);
export const planeBulkheads = [
  planeBox(0, cabinFloor, cabinSides.front + 0.08, 2 * cabinSides.x, wallHeight, 0.16),
  planeBox(0, cabinFloor, cabinSides.back - 0.08, 2 * cabinSides.x, wallHeight, 0.16),
  ...[-1, 1].map(side => planeBox(side * 1.79, cabinFloor, galleyStart, 1.86, wallHeight, 0.16)),
];

const landingEdge = -4.07;
const landingEnd = -cabinSides.x + 0.09;
const stairWidth = 2.8;
const stepCount = 10;
const tread = (landingEdge - boardingFoot) / stepCount;
const rise = cabinFloor / stepCount;
export const planeSteps = Array.from({ length: stepCount }, (_, i) => {
  const top = (i + 1) * rise;
  return flat(planeBox(boardingFoot + (i + 0.5) * tread, Math.max(0, top - 0.26), boardingDoor.z,
    tread, Math.min(top, 0.26), stairWidth));
});
export const planeLanding = flat(planeBox((landingEnd + landingEdge) / 2, cabinFloor - 0.23, boardingDoor.z,
  landingEnd - landingEdge, 0.23, stairWidth));
export const planeGuard = [-1, 1].flatMap(side => [...planeSteps, planeLanding].map(part => ({
  ...part, y: part.y + part.height, height: 0.92, depth: 0.07,
  z: part.z + side * (stairWidth / 2 - 0.035), surface: undefined,
})));

export function createPlaneDoor() {
  const at = planeBox(-wallX, cabinFloor, boardingDoor.z, 0, 0, 0);
  return createDoorLeaf({ ...at, id: 'airport-plane-boarding', yaw: at.yaw + Math.PI / 2 },
    boardingDoor.width, boardingDoor.height, sideWidth, '#E4EDF0', 'service');
}

export const planeSeats = [-2.65, -0.25, 2.15, 4.55].flatMap((z, row) => [-1, 1].map((side): RestPlace => {
  const collider = planeBox(side * 1.77, cabinFloor, z, 1.09, 1.36, 1.02);
  collider.yaw += Math.PI;
  const surfaceHeight = 0.58;
  return { ...collider, id: `airport-plane-seat-${row + 1}${side === -1 ? 'A' : 'B'}`,
    y: cabinFloor + surfaceHeight + 0.2, kind: 'chair', surfaceHeight, collider };
}));

export const galleyCounter = planeBox(1.95, cabinFloor, 8.22, 1.14, 1.06, 1.94);
export const galleyCart = planeBox(-1.89, cabinFloor, 8.22, 1.12, 1.02, 1.44);

export function createPlaneGalley(): CarrySet {
  const table = { ...galleyCart };
  return {
    table,
    items: [{ id: 'airport-plane-galley-mug', kind: 'mug', x: table.x - 0.19, y: table.y + table.height, z: table.z, collider: table }],
  };
}

export const enginePositions = [-5.65, 5.65] as const;
const exteriorWalls = [
  span(0, 0.96, cabinSides.front, cabinSides.back, 4.3, 0.64),
  span(0, 1.62, -12.2, cabinSides.front, 4.25, 2.2),
  span(0, 1.24, cabinSides.back, 12.15, 4.02, 2.72),
  ...enginePositions.map(x => span(x, 0.5, -2.9, 0.95, 1.85, 1.85)),
  ...[-1, 1].flatMap(side => [
    span(side * 4.15, 2.19, -2.55, 2.9, 3.25, 0.32),
    span(side * 7.38, 2.35, -1.1, 2.75, 3.17, 0.27),
    span(side * 10.38, 2.47, 0.35, 2.66, 2.83, 0.24),
  ]),
];

export const planeWalls = [
  ...planeSideWalls, planeFloor, planeCeiling, ...planeBulkheads, ...planeSteps, planeLanding, ...planeGuard,
  ...planeSeats.map(seat => seat.collider), galleyCounter, ...exteriorWalls,
];
