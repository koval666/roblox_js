import { expect, test } from 'vitest';
import { blockUpperRooms } from './blocks';
import { segmentFraction, walk } from './collision';
import { toggleDoor, updateDoor } from './doors';
import { createPublicDoors, isVehicleEntrance } from './publicDoors';
import { motelId, motelRoomEntrances } from './motel';
import { createPublicFurniture } from './publicFurniture';
import { publicInteriors } from './publicRooms';
import { localBox, type WallBox } from './structures';

const grid = 0.42;
const moves = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;
const near = (a: number, b: number) => Math.abs(a - b) < 0.001;
const furniture = createPublicFurniture();

function inside(point: Pick<WallBox, 'x' | 'y' | 'z'>, room: WallBox) {
  const dx = point.x - room.x;
  const dz = point.z - room.z;
  const sin = Math.sin(room.yaw);
  const cos = Math.cos(room.yaw);
  return near(point.y, room.y)
    && Math.abs(dx * cos - dz * sin) < room.width / 2 - 0.65
    && Math.abs(dx * sin + dz * cos) < room.depth / 2 - 0.65;
}

test.each(publicInteriors)('$building.id — путь от входов во все комнаты и обратно', ({ building, parts, rooms }) => {
  const box = localBox(building);
  const solids = parts.filter(part => part.kind !== 'finish' && part.kind !== 'trim');
  const entries = building.id === motelId ? [...building.entrances, ...motelRoomEntrances] : building.entrances;
  const doors = createPublicDoors().filter(door => entries.some(entry => entry.id === door.id));
  for (const door of doors) {
    const entry = entries.find(entry => entry.id === door.id)!;
    toggleDoor(door, entry.approach);
    updateDoor(door, entry.approach, 1);
    expect(door.progress, entry.id).toBe(1);
  }
  const props = furniture.find(({ building: item }) => item === building)!.colliders;
  const walls = [...building.walls, ...solids.map(part => part.bounds), ...doors.map(door => door.collider), ...props];
  const surfaces = walls.filter(wall => wall.surface);
  const point = (x: number, y: number, z: number) => box(x, y, z, 0, 0, 0);
  const doorZ = -building.depth / 2;
  const firstEntrance = building.entrances[0].at;
  const startZ = 1.1 + (firstEntrance.x - building.x) * Math.sin(building.yaw)
    + (firstEntrance.z - building.z) * Math.cos(building.yaw);
  const destinations = [...rooms.map(room => ({ id: room.id, bounds: room.bounds }))];

  for (const { id, offset, approach } of building.entrances) {
    const inside = point(offset, 0.01, startZ);
    const dx = inside.x - approach.x;
    const dz = inside.z - approach.z;
    const entered = walk(approach, dx, dz, walls, surfaces, 0.65);
    expect(entered, id).toMatchObject({ grounded: true });
    expect(entered.x, id).toBeCloseTo(inside.x);
    expect(entered.z, id).toBeCloseTo(inside.z);
    const back = walk(entered, -dx, -dz, walls, surfaces, 0.65);
    expect(back.x, id).toBeCloseTo(approach.x);
    expect(back.z, id).toBeCloseTo(approach.z);
    expect(segmentFraction({ ...inside, y: 1.15 }, { ...approach, y: 1.55 }, walls, 0.2), id).toBe(1);
    if (isVehicleEntrance(id)) {
      const bay = point(offset, 1.2, doorZ + 5);
      expect(segmentFraction({ ...approach, y: bay.y }, bay, walls, 1.05), id).toBe(1);
    }
    // Все входы должны вести в ту же сеть помещений. Узкая цель у проёма
    // связывает прямой путь с поиском путей внутри здания.
    destinations.push({ id, bounds: { ...inside, width: 2.3, depth: 2.3 } });
  }

  const { offset } = building.entrances[0];
  const start = point(offset, 0.01, startZ);
  const queue = [{ i: 0, j: 0, position: start }];
  const seen = new Set<string>();
  for (let index = 0; index < queue.length && destinations.length; index++) {
    const { i, j, position } = queue[index];
    for (let n = destinations.length - 1; n >= 0; n--) {
      if (inside(position, destinations[n].bounds)) destinations.splice(n, 1);
    }
    for (const [di, dj] of moves) {
      const u = i + di;
      const v = j + dj;
      const x = offset + u * grid;
      const z = startZ + v * grid;
      if (Math.abs(x) >= building.width / 2 || z <= doorZ || z >= -doorZ) continue;
      const target = point(x, position.y, z);
      const dx = target.x - position.x;
      const dz = target.z - position.z;
      const next = walk(position, dx, dz, walls, surfaces, 0.11);
      if (!next.grounded || !near(next.x, target.x) || !near(next.z, target.z)) continue;
      const key = `${u},${v},${next.y.toFixed(4)}`;
      if (seen.has(key)) continue;
      const back = walk(next, -dx, -dz, walls, surfaces, 0.11);
      if (!back.grounded || !near(back.x, position.x) || !near(back.y, position.y) || !near(back.z, position.z)) continue;
      seen.add(key);
      queue.push({ i: u, j: v, position: { ...target, y: next.y } });
    }
  }
  expect(destinations.map(({ id }) => id), `Максимальная высота по пути — ${Math.max(...queue.map(item => item.position.y))}`).toEqual([]);

  for (const room of rooms) {
    expect(room.bounds.width, room.id).toBeGreaterThan(1.8);
    expect(room.bounds.depth, room.id).toBeGreaterThan(1.4);
    expect(room.bounds.height, room.id).toBeGreaterThan(2.1);
    if (!room.doorway) continue;
    const door = localBox({ ...room.doorway, y: room.bounds.y });
    const from = door(0, 1.15, -0.8, 0, 0, 0);
    const to = door(0, 1.55, 0.8, 0, 0, 0);
    expect(segmentFraction(from, to, walls, 0.2), room.id).toBe(1);
  }
});

test('комнаты имеют уникальные ID, а верхние заведения закреплены за своими зданиями', () => {
  const rooms = publicInteriors.flatMap(interior => interior.rooms.map(room => ({
    ...room, buildingId: interior.building.id,
  })));
  expect(new Set(rooms.map(room => room.id)).size).toBe(rooms.length);
  for (const { id, buildingId } of blockUpperRooms) {
    const room = rooms.find(item => item.id === id);
    expect(room?.buildingId).toBe(buildingId);
    expect(room?.bounds.y ?? 0).toBeGreaterThan(3);
  }
});

test('палаты, МРТ и операционная выходят в один коридор внизу, лаборатория осталась наверху', () => {
  const { rooms } = publicInteriors.find(({ building }) => building.id === 'town-hospital')!;
  const landing = rooms.find(({ id }) => id === 'town-hospital-landing')!;
  const laboratory = rooms.find(({ id }) => id === 'town-hospital-laboratory')!;
  expect(laboratory.bounds.y).toBe(landing.bounds.y);
  const reception = rooms.find(({ id }) => id === 'town-hospital-reception')!;
  const corridor = ['emergency', 'xray', 'wards', 'operating-room'].map(suffix =>
    rooms.find(({ id }) => id === 'town-hospital-' + suffix)!);
  for (const room of corridor) {
    expect(room.bounds.y).toBe(reception.bounds.y);
    expect(room.doorway?.width).toBeGreaterThan(1.8);
  }
  expect(new Set(corridor.map(room => JSON.stringify(room.doorway))).size).toBe(4);
});

test('кинозал расположен у первой двери справа от входного холла Haven Plaza', () => {
  const { building, rooms } = publicInteriors.find(({ building }) => building.id === 'town-plaza')!;
  const { bounds: hall } = rooms.find(({ id }) => id === 'town-plaza-concourse')!;
  const cinema = rooms.find(({ id }) => id === 'town-plaza-cinema')!;
  const offset = (room: WallBox) => ({
    right: (room.x - building.x) * Math.cos(building.yaw) - (room.z - building.z) * Math.sin(building.yaw),
    ahead: (room.x - building.x) * Math.sin(building.yaw) + (room.z - building.z) * Math.cos(building.yaw),
  });
  expect(cinema.bounds.y).toBe(hall.y);
  const rightWing = rooms.filter(({ bounds, doorway }) => bounds.y === hall.y && doorway && offset(bounds).right > 0)
    .sort((a, b) => offset(a.bounds).ahead - offset(b.bounds).ahead);
  expect(rightWing.map(({ id }) => id)).toEqual(['town-plaza-cinema', 'town-plaza-games', 'town-plaza-news']);
});
