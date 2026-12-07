import { playerRadius, supportHeight } from './collision';
import type { World } from './game';
import type { Pose } from './map';
import { landingClear } from './roofs';
import { localBox, type WallBox } from './structures';

const box = localBox({ x: 0, y: 0, z: 0, yaw: 0 });
const lawnY = 0.036;
const cemeteryId = 'town-cemetery';

// Могила шире тела персонажа. Надгробие стоит за шахтой и обращено к больнице.
export const cemeteryOpening = { minX: -0.2, maxX: 2.2, minZ: 90.98, maxZ: 92.8 };
const { minX, maxX, minZ, maxZ } = cemeteryOpening;
const shaftWidth = maxX - minX;
const shaftDepth = maxZ - minZ;
const shaftX = (minX + maxX) / 2;
const shaftZ = (minZ + maxZ) / 2;

function lawn(x0: number, x1: number, z0: number, z1: number): WallBox {
  return { ...box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, lawnY, z1 - z0), surface: 'flat' };
}

export const cemetery = {
  id: cemeteryId,
  lawn: [lawn(-8, 14, 87.5, minZ), lawn(-8, 14, maxZ, 94.5),
    lawn(-8, minX, minZ, maxZ), lawn(maxX, 14, minZ, maxZ)],
  edging: [box(-8.01, 0, 91, 0.19, 0.11, 7.13), box(3, 0, 94.5, 22.21, 0.11, 0.19),
    box(1.7, 0, 87.5, 19.6, 0.11, 0.19)],
  graves: [-5, -2, shaftX, 4, 7].map((x, i) => ({
    id: `${cemeteryId}-grave-${i + 1}`,
    marker: box(x, lawnY, 93.03, 1.14, [0.94, 0.83, 1.04, 0.9, 0.98][i], 0.36),
    secret: i === 2,
  })),
  trees: [box(-6.4, lawnY, 89.32, 0.61, 3.4, 0.61), box(10.3, lawnY, 92.95, 0.7, 3.7, 0.7)],
  sign: { ...box(8.65, 1.36, 88.65, 3.12, 0.53, 0.14), label: 'Кладбище', background: '#34433B' },
  signPosts: [7.41, 9.89].map(x => box(x, lawnY, 88.65, 0.13, 1.54, 0.13)),
};

export const cemeteryWalls: WallBox[] = [
  ...cemetery.lawn, ...cemetery.graves.map(({ marker }) => marker),
  ...cemetery.trees, ...cemetery.signPosts, cemetery.sign,
];

const floorY = -4.95;
const ceilingY = -2.3;
const chamberWidth = 6.7;
const chamberDepth = 7.15;
const chamberZ = maxZ + chamberDepth / 2;
const roomHeight = ceilingY - floorY;
const wallWidth = 0.24;
const wings = (chamberWidth - shaftWidth) / 2;

const shaftLining = [
  ...[minX - wallWidth / 2, maxX + wallWidth / 2].map(x =>
    box(x, floorY, shaftZ, wallWidth, lawnY - floorY, shaftDepth + 2 * wallWidth)),
  box(shaftX, floorY, minZ - wallWidth / 2, shaftWidth, lawnY - floorY, wallWidth),
  box(shaftX, ceilingY, maxZ + wallWidth / 2, shaftWidth, lawnY - ceilingY, wallWidth),
];

const chamberShell = [
  ...[-1, 1].flatMap(side => [
    box(shaftX + side * (chamberWidth + wallWidth) / 2, floorY, chamberZ, wallWidth, roomHeight, chamberDepth),
    box(shaftX + side * (shaftWidth + wings) / 2, floorY, maxZ + wallWidth / 2, wings, roomHeight, wallWidth),
  ]),
  box(shaftX, floorY, maxZ + chamberDepth, chamberWidth + 2 * wallWidth, roomHeight, wallWidth),
  box(shaftX, ceilingY, chamberZ, chamberWidth + 2 * wallWidth, wallWidth, chamberDepth),
];

const surfaces: WallBox[] = [
  { ...box(shaftX, floorY - 0.15, shaftZ, shaftWidth, 0.15, shaftDepth), surface: 'flat' },
  { ...box(shaftX, floorY - 0.15, chamberZ, chamberWidth, 0.15, chamberDepth), surface: 'flat' },
];
const coffin = box(shaftX, floorY, 98.22, 2.65, 0.78, 1.16);

export const cemeteryCoffin = {
  id: 'town-cemetery-coffin', from: cemetery.id, y: floorY, coffin, shaftLining, chamberShell, surfaces,
  walls: [...surfaces, ...shaftLining, ...chamberShell, coffin],
};

export const cemeteryExit = {
  id: `${cemeteryCoffin.id}-ladder`, kind: 'cemetery' as const, label: 'Подняться из склепа',
  x: shaftX, y: floorY + 1.3, z: minZ + 0.11,
};

export function entersCemetery(player: Pick<Pose, 'x' | 'y' | 'z'> & { grounded: boolean; swimming: boolean }) {
  const padding = playerRadius + 0.025;
  return player.grounded && !player.swimming && player.y <= lawnY + 0.02
    && player.x >= minX + padding && player.x <= maxX - padding
    && player.z >= minZ + padding && player.z <= maxZ - padding;
}

export function cemeteryLanding({ walls, surfaces }: Pick<World, 'walls' | 'surfaces'>) {
  // Несколько точек на дорожке позволяют выйти, даже когда у могилы оставили машину.
  return [0, -2.5, 2.5, -5, 5, 11].map(offset => {
    const at = { x: shaftX + offset, y: lawnY, z: minZ - 1.24, yaw: Math.PI };
    return { ...at, y: supportHeight(at, surfaces) };
  }).find(at => landingClear(at, walls));
}
