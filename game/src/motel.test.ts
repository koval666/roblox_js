import { expect, test } from 'vitest';
import { blockBuildings, blockGround } from './blocks';
import { type Door } from './doors';
import { actionLabel, createWorld, currentTarget, step } from './game';
import { motelGround, motelId, motelRoomEntrances, motelStairs, motelUpper } from './motel';
import { localBox } from './structures';
import { walkSpeed } from './swim';

const motel = blockBuildings.find(({ id }) => id === motelId)!;
const box = localBox(motel);
const point = (x: number, z: number) => box(x, 0, z, 0, 0, 0);
const input = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const parking = blockGround.find(({ id }) => id === 'town-motel-parking')!;
const stairsBottom = point(motelStairs.x, motelStairs.from - 0.37);
const gallery = point(motelStairs.x, -0.67);
const eastWalk = point(motelStairs.x, -9.15);
const westWalk = point(-5.28, -9.15);
const westGallery = point(-5.28, -0.67);

test.each([
  { room: 1, path: [westWalk], aisle: -9.2 },
  { room: 2, path: [westWalk], aisle: -9.2 },
  { room: 3, path: [westWalk, westGallery], aisle: -3.4 },
  { room: 4, path: [eastWalk, stairsBottom, gallery], furniture: [point(-4.8, 4.01), point(-4.8, 5.43)] },
  { room: 5, path: [eastWalk, stairsBottom, gallery], furniture: [point(1.65, 3.99), point(4.47, 3.99)] },
  { room: 6, path: [eastWalk, stairsBottom, gallery], aisle: 9.22 },
  { room: 7, path: [eastWalk, stairsBottom, gallery, westGallery], aisle: -9.2 },
  { room: 8, path: [eastWalk, stairsBottom, gallery, westGallery], aisle: -9.2 },
])('B07 мотель: от парковки к номеру $room, к мебели и обратно', ({ room, path, aisle, furniture }) => {
  const world = createWorld('island');
  const { player } = world;
  const start = { x: parking.x, y: 0, z: parking.z };
  Object.assign(player, start);

  function face({ x, z }: { x: number; z: number }) {
    world.yaw = Math.atan2(x - player.x, z - player.z);
  }

  function go(target: { x: number; z: number }) {
    const distance = Math.hypot(target.x - player.x, target.z - player.z);
    if (distance < 0.00001) return;
    const leg = `(${player.x.toFixed(2)}, ${player.z.toFixed(2)}) → (${target.x.toFixed(2)}, ${target.z.toFixed(2)})`;
    face(target);
    step(world, { ...input, moveZ: 1 }, distance / walkSpeed);
    expect(player.x, leg).toBeCloseTo(target.x);
    expect(player.z, leg).toBeCloseTo(target.z);
    expect(player, leg).toMatchObject({ grounded: true, swimming: false });
  }

  function useDoor(door: Door, progress: number) {
    face(door);
    expect(currentTarget(world)).toBe(door);
    step(world, { ...input, interactions: 1 }, 0.5);
    expect(door.progress).toBe(progress);
  }

  const entry = motelRoomEntrances.find(({ id }) => id === `${motelId}-room-${room}`)!;
  const door = world.doors.find(({ id }) => id === entry.id)!;
  const sideWing = [1, 2, 7, 8].includes(room);
  const outsideRoom = sideWing ? point(-5.28, entry.offset) : point(entry.offset, -0.67);
  const insideRoom = localBox(entry.at)(0, 0, 1.12, 0, 0, 0);
  const floor = room < 4 ? motelGround : motelUpper;
  path.forEach(go);
  go(outsideRoom);
  expect(player.y).toBeCloseTo(floor);
  useDoor(door, 1);
  go(insideRoom);

  const motelFurniture = world.publicFurnished.find(({ building }) => building === motel)!;
  const roomFurniture = motelFurniture.rooms.find(({ id }) => id === entry.id)!;
  const place = roomFurniture.places.find(({ kind }) => kind === (room === 4 ? 'chair' : 'bed'))!;
  const center = point(aisle ?? 0, sideWing ? entry.offset : 3.65);
  // Перед поворотом в продольный проход обходим открытую створку.
  const points = furniture ?? [
    ...(sideWing ? [] : [point(entry.offset, 3.65)]),
    center,
    ...(sideWing ? [{ x: center.x, z: place.z }] : []),
  ];
  points.forEach(go);
  face(place);
  expect(currentTarget(world)).toBe(place);
  expect(actionLabel(place, world)).toBe(room === 4 ? 'Сесть' : 'Лечь');
  step(world, { ...input, interactions: 1 }, 1 / 60);
  expect(player.rest).toBe(place);
  expect(actionLabel(place, world)).toBe('Встать');
  step(world, { ...input, interactions: 1 }, 1 / 60);
  expect(player.rest).toBeUndefined();
  [...points].reverse().forEach(go);

  go(insideRoom);
  go(outsideRoom);
  useDoor(door, 0);
  [...path].reverse().forEach(go);
  go(start);
  expect(player.y).toBeLessThan(0.1);
});
