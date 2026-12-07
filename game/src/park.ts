import type { RestPlace } from './rest';
import type { WallBox } from './structures';

export const fountainSides = 48;

export function fountainRadius(angle: number) {
  return 3.04 + 0.35 * Math.cos(4 * angle);
}

export const parkPoolBounds = { minX: -22.5, maxX: -11, minZ: -3.8, maxZ: 8.5 };

export function parkWaterAt({ x, y, z }: Pick<WallBox, 'x' | 'y' | 'z'>) {
  const { minX, maxX, minZ, maxZ } = parkPoolBounds;
  return y === 0 && x > minX && x < maxX && z > minZ && z < maxZ;
}

export function parkBox(x: number, y: number, z: number, width: number, height: number, depth: number, yaw = 0): WallBox {
  return { x, y, z, width, height, depth, yaw };
}

export const parkTrees = [
  { trunk: parkBox(-8.1, 0, -3.8, 0.7, 3.6, 0.7), turn: 0.1, shade: 0 },
  { trunk: parkBox(-7.1, 0, 16.6, 0.68, 3.6, 0.68), turn: 2.2, shade: 1 },
  { trunk: parkBox(14.4, 0, 12.8, 0.62, 3.3, 0.62), turn: 0.6, shade: 0 },
];

export const parkPlanters = [
  parkBox(6.8, 0, -5.4, 1.24, 0.54, 1.24),
  parkBox(10.9, 0, -5.4, 1.24, 0.54, 1.24),
  parkBox(16.2, 0, -5.4, 1.24, 0.54, 1.24),
  parkBox(16.2, 0, 4.1, 1.24, 0.54, 1.24),
  parkBox(16.2, 0, 8.6, 1.24, 0.54, 1.24),
  parkBox(-4.9, 0, -5.4, 1.24, 0.54, 1.24),
];

export const parkBollards = [
  [2.3, -5.4], [8.1, -5.4], [13.7, -5.4], [-2.3, -5.4],
  [16.2, -2.15], [16.2, 1.95], [16.2, 6.3],
].map(([x, z]) => parkBox(x, 0, z, 0.27, 0.82, 0.27));

function seat(id: string, collider: WallBox, surfaceHeight: number): RestPlace {
  const { x, y, z, yaw } = collider;
  return { id, x, y: y + surfaceHeight + 0.2, z, yaw, kind: 'chair', collider, surfaceHeight };
}

export const parkBenches = [
  seat('town-park-bench-west', parkBox(-5.15, 0, 2.7, 2.45, 1.14, 0.82, Math.PI / 2), 0.56),
  seat('town-park-bench-east', parkBox(6.35, 0, 5.75, 2.45, 1.14, 0.82, Math.PI), 0.56),
];

export const parkSwing = { x: -4.5, z: 10.7, height: 3.52, width: 6.8 };

export const parkSwingSeats = [-1.9, 0, 1.9].map((offset, index) =>
  seat(`town-playground-swing-${index + 1}`, parkBox(parkSwing.x + offset, 0, parkSwing.z, 0.94, 0.6, 0.58), 0.6));

export const parkSeats = [...parkBenches, ...parkSwingSeats];

export const parkSwingPosts = [-1, 1].flatMap(side => [-1, 1].map(end =>
  parkBox(parkSwing.x + side * 3.05, 0, parkSwing.z + end * 0.95, 0.18, 3.54, 0.18)));

const flat = (box: WallBox): WallBox => ({ ...box, surface: 'flat' });

const stepHeight = 0.16;
const slideStepCount = 15;
export const parkPoolSlide = { x: -18.7, baseZ: 10.5, top: slideStepCount * stepHeight, width: 1.68 };
export const parkPoolStairs = Array.from({ length: slideStepCount }, (_, i) => flat(
  parkBox(parkPoolSlide.x, 0, parkPoolSlide.baseZ + 0.68 + (slideStepCount - i - 0.5) * 0.28,
    parkPoolSlide.width, (i + 1) * stepHeight, 0.28),
));
export const parkSlideDeck = flat(parkBox(parkPoolSlide.x, 0, parkPoolSlide.baseZ,
  parkPoolSlide.width, parkPoolSlide.top, 1.36));

const chuteLength = 4.96;
const chuteLip = 0.16;
export const parkSlideChute: WallBox = {
  ...parkBox(parkPoolSlide.x, chuteLip, parkPoolSlide.baseZ - 0.68 - chuteLength / 2,
    parkPoolSlide.width, parkPoolSlide.top - chuteLip, chuteLength),
  surface: 'ramp',
};

const fountainWallCount = fountainSides / 2;
const fountainWalls = Array.from({ length: fountainWallCount }, (_, i) => {
  const angle = 2 * Math.PI * i / fountainWallCount;
  const next = 2 * Math.PI * (i + 1) / fountainWallCount;
  const point = (a: number) => [Math.sin(a) * fountainRadius(a), Math.cos(a) * fountainRadius(a)];
  const [ax, az] = point(angle);
  const [bx, bz] = point(next);
  return parkBox((ax + bx) / 2, 0, (az + bz) / 2, Math.abs(bx - ax) + 0.29, 0.68, Math.abs(bz - az) + 0.29);
});

export const parkWalls: WallBox[] = [
  ...fountainWalls, parkBox(0, 0, 0, 0.9, 2.1, 0.9),
  ...parkTrees.map(({ trunk }) => trunk), ...parkPlanters, ...parkBollards,
  ...parkSeats.map(({ collider }) => collider), ...parkSwingPosts,
  ...parkPoolStairs, parkSlideDeck, parkSlideChute,
  parkBox(parkPoolSlide.x - 0.94, 0, 11.75, 0.13, 3.12, 3.85),
  parkBox(parkPoolSlide.x + 0.94, 0, 11.75, 0.13, 3.12, 3.85),
];
