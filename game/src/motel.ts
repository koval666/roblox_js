import type { BlockBuilding } from './blocks';
import { localBox, type WallBox } from './structures';

export const motelId = 'town-motel';
export const motelGround = 0.01;
export const motelUpper = 3.6;
export const motelStairs = { x: 6.9, from: -7.65, to: -1.5, width: 2.16 };
export const motelUmbrellas = [{ x: -1.6, z: -4.65 }, { x: 3.05, z: -4.65 }] as const;

const pose = { x: -18, y: 0, z: -41, yaw: Math.PI };
const box = localBox(pose);
const left = -12;
const right = 12;
const front = -8.5;
const back = 8.5;
const cornerX = -6.6;
const cornerZ = 1.1;
const galleryX = -4;
const galleryZ = motelStairs.to;
const height = 7.2;
const shell = 0.24;

export const motelPaint = {
  wood: '#746052',
  post: '#6A7073',
  roof: '#34363C',
  slab: '#E5E0D4',
  guard: '#463B35',
  frame: '#292A2E',
  glass: '#799596',
  darkInterior: '#53453C',
  lightInterior: '#E4D6B5',
};

type MotelRoom = {
  suffix: string;
  label: string;
  x: readonly [number, number];
  z: readonly [number, number];
  entranceX?: number;
  entranceZ?: number;
  elevation: number;
};

const rooms: readonly MotelRoom[] = [
  { suffix: 'lobby', label: 'Стойка регистрации', x: [6, right], z: [cornerZ, back], entranceX: 9.85, elevation: motelGround },
  { suffix: 'room-1', label: 'Номер 1', x: [left, cornerX], z: [front, -3.55], entranceZ: -6.65, elevation: motelGround },
  { suffix: 'room-2', label: 'Номер 2', x: [left, cornerX], z: [-3.55, back], entranceZ: -1.65, elevation: motelGround },
  { suffix: 'room-3', label: 'Номер 3', x: [cornerX, 6], z: [cornerZ, back], entranceX: 0.3, elevation: motelGround },
  { suffix: 'room-4', label: 'Номер 4', x: [cornerX, 0], z: [cornerZ, back], entranceX: -4.8, elevation: motelUpper },
  { suffix: 'room-5', label: 'Номер 5', x: [0, 6], z: [cornerZ, back], entranceX: 1.65, elevation: motelUpper },
  // Открытая створка оставляет место, чтобы встать с кровати.
  { suffix: 'room-6', label: 'Номер 6', x: [6, right], z: [cornerZ, back], entranceX: 10.8, elevation: motelUpper },
  { suffix: 'room-7', label: 'Номер 7', x: [left, cornerX], z: [front, -3.55], entranceZ: -6.65, elevation: motelUpper },
  { suffix: 'room-8', label: 'Номер 8', x: [left, cornerX], z: [-3.55, back], entranceZ: -1.65, elevation: motelUpper },
];

function localEntrance(room: MotelRoom) {
  const across = room.entranceX !== undefined;
  const offset = across ? room.entranceX! : room.entranceZ!;
  const at = across ? box(offset, room.elevation, cornerZ, 0, 0, 0)
    : box(cornerX, room.elevation, offset, 0, 0, 0);
  if (!across) at.yaw -= Math.PI / 2;
  const approach = localBox(at)(0, 0, -1.3, 0, 0, 0);
  const suffix = room.suffix === 'lobby' ? 'main' : room.suffix;
  return { id: `${motelId}-${suffix}`, at, approach, offset, width: 1.95, height: 2.45 };
}

export const motelRoomEntrances = rooms.slice(1).map(localEntrance);
const reception = localEntrance(rooms[0]);

export function createMotel(): BlockBuilding {
  const walls: WallBox[] = [];
  function horizontal(from: number, to: number, y: number, z: number, tall: number) {
    walls.push(box((from + to) / 2, y, z, to - from, tall, shell));
  }
  function vertical(from: number, to: number, y: number, x: number, tall: number) {
    walls.push(box(x, y, (from + to) / 2, shell, tall, to - from));
  }

  vertical(front, back, 0, left, height);
  vertical(cornerZ, back, 0, right, height);
  horizontal(left, right, 0, back, height);
  horizontal(left, cornerX, 0, front, height);

  for (const room of rooms) {
    const { height: doorHeight, width, offset } = localEntrance(room);
    const y = room.elevation;
    const ceiling = y === motelGround ? motelUpper : height;
    const at = room.entranceX === undefined ? cornerX : cornerZ;
    const outer = room.entranceX === undefined ? vertical : horizontal;
    const [from, to] = room.entranceX === undefined ? [room.z[0], Math.min(room.z[1], cornerZ)] : room.x;
    outer(from, offset - width / 2, y, at, ceiling - y);
    outer(offset + width / 2, to, y, at, ceiling - y);
    outer(offset - width / 2, offset + width / 2, y + doorHeight, at, ceiling - y - doorHeight);
    if (room.x[0] === cornerX || room.x[0] === 0 || room.x[0] === 6) vertical(cornerZ, back, y, room.x[0], ceiling - y);
    if (room.z[1] === -3.55) horizontal(left, cornerX, y, room.z[1], ceiling - y);
  }

  walls.push(
    { ...box(-1.3, height, 3.31, 27.3, 0.2, 11.2), surface: 'flat' },
    { ...box(-8, height, -5.57, 11.5, 0.2, 6.56), surface: 'flat' },
  );
  return { ...pose, id: motelId, label: 'Мотель', color: motelPaint.wood,
    width: 24, depth: 17, height, entrances: [reception], walls };
}

type MotelPart = {
  kind: 'floor' | 'finish' | 'guard' | 'step' | 'wall' | 'stairStop';
  bounds: WallBox;
  color?: string;
};
const parts: MotelPart[] = [];

function floor(x1: number, x2: number, z1: number, z2: number, y: number, thickness: number) {
  parts.push({ kind: 'floor', color: motelPaint.slab, bounds: {
    ...box((x1 + x2) / 2, y - thickness, (z1 + z2) / 2, x2 - x1, thickness, z2 - z1), surface: 'flat',
  } });
}

for (const level of [motelGround, motelUpper]) {
  const thickness = level === motelGround ? 0.04 : 0.19;
  floor(left, right, galleryZ, back, level, thickness);
  floor(left, galleryX, front, galleryZ, level, thickness);
}
floor(galleryX, 5, -7.25, galleryZ, motelGround, 0.04);

const count = 22;
const tread = (motelStairs.to - motelStairs.from) / count;
for (let i = 0; i < count; i++) {
  const top = motelGround + (motelUpper - motelGround) * (i + 1) / count;
  const z = motelStairs.from + tread * (i + 0.5);
  parts.push({ kind: 'step', color: motelPaint.slab, bounds: {
    ...box(motelStairs.x, top - 0.27, z, motelStairs.width, 0.27, tread), surface: 'flat',
  } });
  for (const side of [-1, 1]) {
    parts.push({ kind: 'stairStop',
      bounds: box(motelStairs.x + side * (motelStairs.width / 2 + 0.035), top, z, 0.075, 0.9, tread) });
  }
}
parts.push({ kind: 'stairStop', bounds: box(motelStairs.x, motelGround, motelStairs.to - 0.06,
  motelStairs.width, motelUpper - 0.95, 0.12) });

function railing(x: number, z: number, width: number, depth: number, y: number) {
  for (const bar of [0.28, 0.58, 0.9]) {
    parts.push({ kind: 'guard', color: motelPaint.guard, bounds: box(x, y + bar, z, width, 0.085, depth) });
  }
  const long = width > depth;
  const span = Math.max(width, depth);
  const slots = Math.ceil(span / 2.3);
  for (let i = 0; i <= slots; i++) {
    const offset = (i / slots - 0.5) * (span - 0.13);
    parts.push({ kind: 'guard', color: motelPaint.guard,
      bounds: box(x + (long ? offset : 0), y, z + (long ? 0 : offset), 0.135, 1.02, 0.135) });
  }
}

const stairLeft = motelStairs.x - motelStairs.width / 2;
const stairRight = motelStairs.x + motelStairs.width / 2;
railing((galleryX + stairLeft) / 2, galleryZ, stairLeft - galleryX, 0.095, motelUpper);
railing((stairRight + right) / 2, galleryZ, right - stairRight, 0.095, motelUpper);
railing(galleryX, (front + galleryZ) / 2, 0.095, galleryZ - front, motelUpper);
railing((cornerX + galleryX) / 2, front, galleryX - cornerX, 0.095, motelUpper);
railing(right, (galleryZ + cornerZ) / 2, 0.095, cornerZ - galleryZ, motelUpper);
railing(-2.32, -7.2, 3.0, 0.1, motelGround);
railing(3.2, -7.2, 3.6, 0.1, motelGround);
railing(-3.82, -5.0, 0.1, 4.4, motelGround);
railing(5, -5.0, 0.1, 4.4, motelGround);

for (const [x, z] of [[galleryX, -8.25], [galleryX, -3.85], [-0.2, galleryZ], [4.05, galleryZ], [11.7, galleryZ]]) {
  parts.push({ kind: 'wall', color: motelPaint.post, bounds: box(x, motelGround, z, 0.27, height, 0.27) });
}
for (const { x, z } of motelUmbrellas) {
  parts.push({ kind: 'stairStop', bounds: box(x, motelGround, z, 1.32, 1.1, 1.32) });
}

export const motelRooms = rooms.map(room => {
  const { x: [x1, x2], z: [z1, z2], elevation: y, label, suffix } = room;
  const ceiling = (y === motelGround ? motelUpper - 0.19 : height);
  const bounds = box((x1 + x2) / 2, y, (z1 + z2) / 2, x2 - x1 - shell, ceiling - y, z2 - z1 - shell);
  const { at, width, height: tall } = localEntrance(room);
  const doorway = suffix === 'lobby' ? undefined : localBox(at)(0, tall + 0.08, -0.15, width, 0.23, 0.06);
  const color = suffix === 'lobby' ? '#33363A' : suffix === 'room-4' ? motelPaint.darkInterior : motelPaint.lightInterior;
  parts.push({ kind: 'finish', color, bounds: { ...bounds, height: 0.009 } });
  return { id: `${motelId}-${suffix}`, label, bounds, doorway };
});
export const motelParts = parts;

export function motelFacade(label: string) {
  const details: (WallBox & { color: string })[] = [];
  function detail(bounds: WallBox, color: string) {
    details.push({ ...bounds, color });
  }

  for (const room of rooms) {
    const { at, height: tall, width } = localEntrance(room);
    const frame = localBox(at);
    for (const side of [-1, 1]) detail(frame(side * (width / 2 + 0.045), 0, -0.143, 0.09, tall + 0.13, 0.055), motelPaint.frame);
    detail(frame(0, tall, -0.143, width, 0.13, 0.055), motelPaint.frame);
    detail(frame(-width / 2 - 0.3, 1.72, -0.159, 0.17, 0.31, 0.07), motelPaint.frame);
    detail(frame(-width / 2 - 0.3, 1.76, -0.199, 0.11, 0.19, 0.021), '#F6E8BE');

    const end = room.entranceX === undefined ? Math.min(room.z[1], cornerZ) : room.x[1];
    const glazingWidth = Math.max(0.38, end - (room.entranceX ?? room.entranceZ!) - width / 2 - 0.45);
    const glazingCenter = width / 2 + 0.14 + glazingWidth / 2;
    const lobby = room.suffix === 'lobby';
    const glassOnLeft = lobby || room.suffix === 'room-6';
    const glassCenter = glassOnLeft ? -2.7 : glazingCenter;
    const glassWidth = glassOnLeft ? 2.45 : glazingWidth;
    const sill = lobby ? 0.27 : 0.87;
    const glassHeight = lobby ? 2.46 : 1.46;
    for (const side of [-1, 1]) {
      detail(frame(glassCenter + side * glassWidth / 2, sill, -0.144, 0.085, glassHeight, 0.068), motelPaint.frame);
      detail(frame(glassCenter, sill + (side + 1) / 2 * glassHeight, -0.144, glassWidth, 0.085, 0.068), motelPaint.frame);
    }
    detail(frame(glassCenter, sill + 0.08, -0.14, glassWidth - 0.08, glassHeight - 0.11, 0.026), motelPaint.glass);
    detail(frame(glassCenter, sill, -0.166, 0.055, glassHeight, 0.045), motelPaint.frame);
    detail(frame(glassCenter, sill + glassHeight * 0.74, -0.16, glassWidth - 0.1, 0.055, 0.035), '#95AAAB');
  }
  detail(box(8.95, 2.99, cornerZ - 0.31, 4.05, 0.52, 0.22), '#F3EBDC');
  for (const room of motelRooms) {
    const at = localBox(room.bounds);
    const { width, height, depth } = room.bounds;
    if (room.id === 'town-motel-room-4') {
      detail(at(0, 0, depth / 2 - 0.13, width - 0.2, height - 0.02, 0.05), motelPaint.darkInterior);
      for (let x = -width / 2 + 0.36; x < width / 2 - 0.2; x += 0.54) {
        detail(at(x, 0.06, depth / 2 - 0.16, 0.016, height - 0.12, 0.017), '#40362F');
      }
      for (const side of [-1, 1]) {
        detail(at(side * (width / 2 - 0.115), 0, 0, 0.047, height - 0.026, depth - 0.29), motelPaint.darkInterior);
      }
    }
    if (room.id === 'town-motel-room-5') {
      detail(at(width / 2 - 0.12, 0, 0, 0.038, height - 0.03, depth - 0.25), '#D4C29F');
      detail(at(1.42, 0.012, 0.74, 2.91, 0.008, 2.36), '#B0A287');
    }
    if (room.id === 'town-motel-lobby') {
      for (let x = -width / 2 + 0.65; x < width / 2; x += 0.65) {
        detail(at(x, 0.01, 0, 0.013, 0.004, depth - 0.07), '#525457');
      }
      for (let z = -depth / 2 + 0.65; z < depth / 2; z += 0.65) {
        detail(at(0, 0.01, z, width - 0.07, 0.004, 0.013), '#525457');
      }
    }
  }
  for (const x of [-3.15, 0.6, 4.15, 8.95]) {
    detail(box(x, height - 0.023, -0.43, 0.46, 0.042, 0.23), '#F4E9C9');
  }
  const sign = { ...box(8.95, 3.04, cornerZ - 0.437, 3.84, 0.41, 0), label, background: '#554B44' };
  return { wallColor: motelPaint.wood, roofColor: motelPaint.roof, details, signs: [sign] };
}
