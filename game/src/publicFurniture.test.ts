import { describe, expect, it } from 'vitest';
import { toggleCabinet, updateCabinets } from './cabinets';
import { toggleCarry } from './carry';
import { movePlayer, playerRadius, segmentFraction } from './collision';
import { findInteraction, type InteractionTarget } from './interaction';
import type { Pose } from './map';
import { createPublicFurniture } from './publicFurniture';
import { publicInteriors } from './publicRooms';
import { endRest, startRest } from './rest';
import { localBox, type WallBox } from './structures';

describe('B04 — мебель общественных зданий', () => {
  it('в торговом зале помещаются оба прилавка, полки и касса', () => {
    const grocery = createPublicFurniture().find(group => group.building.id === 'town-grocery')!;
    expect(grocery.rooms[0].props.map(prop => prop.kind)).toEqual(['bakery', 'shelves', 'reception', 'butcher']);
  });

  it('расставляет мебель и назначает отдельные идентификаторы для всех действий', () => {
    const groups = createPublicFurniture();
    const ids: string[] = [];
    for (const { building, rooms, places, cabinets, tables } of groups) {
      expect(rooms.map(room => room.id)).toEqual(publicInteriors.find(interior => interior.building === building)!.rooms.map(room => room.id));
      for (const room of rooms) expect(room.props.length, room.id).toBeGreaterThan(0);
      ids.push(...places.map(place => place.id), ...cabinets.flatMap(cabinet => cabinet.targets.map(target => target.id)),
        ...tables.flatMap(table => table.items.map(item => item.id)));
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('оставляет путь от входа в комнату к предметам и место для вставания', () => {
    for (const group of createPublicFurniture()) {
      const interior = publicInteriors.find(({ building }) => building === group.building)!;
      const walls = [...group.building.walls, ...interior.parts.filter(({ kind }) => kind !== 'floor' && kind !== 'finish')
        .map(({ bounds }) => bounds), ...group.colliders];
      for (const [index, room] of group.rooms.entries()) {
        const { bounds, doorway } = interior.rooms[index];
        const targets = [...room.places, ...room.tables.flatMap(table => table.items),
          ...room.cabinets.flatMap(cabinet => cabinet.targets)];
        const points = reachablePoints(bounds, doorway, walls);
        expect.soft(points.length, room.id).toBeGreaterThan(0);
        for (const target of targets) {
          const approach = points.find(point => selects(point, target, targets, walls));
          expect.soft(approach, target.id).toBeDefined();
          const place = room.places.find(place => place === target);
          if (place && approach) {
            const player = { ...approach, yaw: 0 };
            startRest(player, place);
            expect.soft(endRest(player, place, walls), place.id).toBe(true);
          }
        }
      }
    }
  });

  it('переиспользует перенос предметов и независимые состояния школьных шкафчиков', () => {
    const groups = createPublicFurniture();
    const school = groups.find(({ building }) => building.id === 'town-school')!;
    const lobby = school.rooms.find(({ id }) => id === 'town-school-lobby')!;
    expect(lobby.props.every(({ kind }) => kind === 'lockers')).toBe(true);
    const [first, second] = lobby.cabinets;
    toggleCabinet(first.targets[0]);
    updateCabinets(school.cabinets, 0.4);
    expect(first.targets[0].progress).toBe(1);
    expect(second.targets[0].progress).toBe(0);
    expect(createPublicFurniture().find(({ building }) => building.id === 'town-school')?.cabinets[0].targets[0].isOpen).toBe(false);

    const cafe = groups.find(({ building }) => building.id === 'town-starbrooks')!;
    const [cup] = cafe.tables[0].items;
    const player: { held: typeof cup | undefined } = { held: undefined };
    toggleCarry(player, cup);
    expect(player.held).toBe(cup);
    toggleCarry(player, cup);
    expect(player.held).toBeUndefined();
  });
});

function selects(point: Pose, target: InteractionTarget, targets: readonly InteractionTarget[], walls: readonly WallBox[]) {
  const yaw = Math.atan2(target.x - point.x, target.z - point.z);
  return [0, -0.8, 0.8].some(turn => findInteraction({ ...point, yaw: yaw + turn }, targets, walls) === target);
}

function reachablePoints(room: WallBox, door: WallBox | undefined, walls: readonly WallBox[]) {
  const walkingArea = localBox(room);
  const sin = Math.sin(room.yaw);
  const cos = Math.cos(room.yaw);
  const increment = 0.28;
  const queue = [{ i: 0, j: 0 }];
  const seen = new Set(['0,0']);
  const result: Pose[] = [];
  const clearanceY = room.y + playerRadius + 0.05;
  function hasSpace({ x, z }: Pose) {
    return segmentFraction({ x, y: clearanceY, z }, { x, y: clearanceY + 0.02, z }, walls, playerRadius) === 1;
  }
  const offsets = [0, 0.26, 0.52, -0.26, -0.52];
  const start = door
    ? offsets.filter(x => Math.abs(x) < door.width / 2 - playerRadius)
      .flatMap(x => [0.73, 0.94, 1.14].map(z => localBox(door)(x, room.y - door.y, z, 0, 0, 0)))
      .find(hasSpace)
    : offsets.flatMap(x => [0, -0.7, 0.7].map(z => walkingArea(x, 0, z, 0, 0, 0))).find(hasSpace);
  if (!start) return result;
  const { x: startX, z: startZ } = start;

  function point(i: number, j: number) {
    return { x: startX + (i * cos + j * sin) * increment, y: room.y,
      z: startZ + (j * cos - i * sin) * increment, yaw: room.yaw };
  }

  for (const { i, j } of queue) {
    const at = point(i, j);
    result.push(at);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const key = `${i + di},${j + dj}`;
      if (seen.has(key)) continue;
      const next = point(i + di, j + dj);
      const x = next.x - room.x;
      const z = next.z - room.z;
      if (Math.abs(x * cos - z * sin) > room.width / 2 || Math.abs(x * sin + z * cos) > room.depth / 2) continue;
      const moved = movePlayer(at, next.x - at.x, next.z - at.z, walls);
      if (Math.hypot(next.x - moved.x, next.z - moved.z) > 1e-5) continue;
      seen.add(key);
      queue.push({ i: i + di, j: j + dj });
    }
  }
  return result;
}
