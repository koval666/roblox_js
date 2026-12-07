import { expect, test } from 'vitest';
import { blockBuildings } from './blocks';
import { type Door } from './doors';
import { actionLabel, createWorld, currentTarget, step } from './game';
import { motelId, motelRoomEntrances, motelStairs, motelUpper } from './motel';
import { localBox } from './structures';
import { walkSpeed } from './swim';

const motel = blockBuildings.find(({ id }) => id === motelId)!;
const box = localBox(motel);
const point = (x: number, z: number) => box(x, 0, z, 0, 0, 0);
const input = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };

test.each([
  { room: 4, item: 'bath', action: 'Сесть', approach: point(-4.8, 5.43), turn: point(-4.8, 4.01) },
  { room: 5, item: 'bed', action: 'Лечь', approach: point(4.47, 3.99), turn: point(1.65, 3.99) },
])('мотель: от парковки к номеру $room, к мебели и обратно', ({ room, item, action, approach, turn }) => {
  const world = createWorld('island');
  const { player } = world;
  const start = point(motelStairs.x, -10.35);
  Object.assign(player, start);

  function face({ x, z }: { x: number; z: number }) {
    world.yaw = Math.atan2(x - player.x, z - player.z);
  }

  function go(target: { x: number; z: number }) {
    const distance = Math.hypot(target.x - player.x, target.z - player.z);
    if (distance < 0.00001) return;
    face(target);
    step(world, { ...input, moveZ: 1 }, distance / walkSpeed);
    expect(player.x, JSON.stringify(target)).toBeCloseTo(target.x);
    expect(player.z, JSON.stringify(target)).toBeCloseTo(target.z);
    expect(player.grounded).toBe(true);
  }

  function useDoor(door: Door, progress: number) {
    face(door);
    expect(currentTarget(world)).toBe(door);
    step(world, { ...input, interactions: 1 }, 0.5);
    expect(door.progress).toBe(progress);
  }

  const entry = motelRoomEntrances.find(({ id }) => id === `${motelId}-room-${room}`)!;
  const door = world.doors.find(({ id }) => id === entry.id)!;
  const stairsBottom = point(motelStairs.x, motelStairs.from - 0.37);
  const gallery = point(motelStairs.x, -0.67);
  const outsideRoom = point(entry.offset, -0.67);
  const insideRoom = localBox(entry.at)(0, 0, 1.12, 0, 0, 0);
  go(stairsBottom);
  go(gallery);
  expect(player.y).toBeCloseTo(motelUpper);
  go(outsideRoom);
  useDoor(door, 1);
  go(insideRoom);
  go(turn);
  go(approach);

  const furniture = world.publicFurnished.find(({ building }) => building === motel)!;
  const place = furniture.places.find(({ id }) => id === `${entry.id}-${item}`)!;
  face(place);
  expect(currentTarget(world)).toBe(place);
  expect(actionLabel(place, world)).toBe(action);
  step(world, { ...input, interactions: 1 }, 1 / 60);
  expect(player.rest).toBe(place);
  step(world, { ...input, interactions: 1 }, 1 / 60);
  expect(player.rest).toBeUndefined();

  go(approach);
  go(turn);
  go(insideRoom);
  go(outsideRoom);
  useDoor(door, 0);
  go(gallery);
  go(stairsBottom);
  go(start);
  expect(player.y).toBeLessThan(0.1);
});
