import { describe, expect, it } from 'vitest';
import { toggleCabinet, updateCabinets } from './cabinets';
import { toggleCarry } from './carry';
import { movePlayer, playerRadius, segmentFraction } from './collision';
import { actionLabel, createWorld, currentTarget, step } from './game';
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

  it('в кабинете English четыре места за партами обращены к доске', () => {
    const world = createWorld('island');
    const interior = publicInteriors.find(({ building }) => building.id === 'town-school')!;
    const room = interior.rooms.find(({ id }) => id === 'town-school-study')!;
    const school = world.publicFurnished.find(({ building }) => building.id === 'town-school')!;
    const study = school.rooms.find(({ id }) => id === room.id)!;
    const board = study.props.find(({ kind }) => kind === 'whiteboard')!.bounds;
    const desks = study.props.filter(({ kind }) => kind === 'schoolDesk');
    expect(room.label).toBe('English');
    expect(desks).toHaveLength(4);
    expect(study.places).toHaveLength(4);

    for (const [i, seat] of study.places.entries()) {
      const desk = localBox(seat)(0, 0, 1.3, 0, 0, 0);
      expect(desks[i].bounds.x).toBeCloseTo(desk.x);
      expect(desks[i].bounds.z).toBeCloseTo(desk.z);
      expect((board.x - seat.x) * Math.sin(seat.yaw) + (board.z - seat.z) * Math.cos(seat.yaw)).toBeGreaterThan(0);
    }

    const points = reachablePoints(room.bounds, room.doorway, world.walls);
    const seat = study.places[0];
    const pose = points.map(point => aimAt(point, seat, study.places, world.walls)).find(Boolean)!;
    expect(pose).toBeDefined();
    Object.assign(world.player, pose);
    world.yaw = pose.yaw;
    expect(currentTarget(world)).toBe(seat);
    const input = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 };
    step(world, input, 1 / 60);
    expect(world.player.rest).toBe(seat);
    step(world, input, 1 / 60);
    expect(world.player.rest).toBeUndefined();
  });

  it('в операционной можно лечь и встать, а в лаборатории открыть и закрыть шкаф и ящик', () => {
    const world = createWorld('island');
    const hospital = world.publicFurnished.find(({ building }) => building.id === 'town-hospital')!;
    const interior = publicInteriors.find(({ building }) => building === hospital.building)!;
    const surgery = hospital.rooms.find(({ id }) => id === 'town-hospital-operating-room')!;
    const lab = hospital.rooms.find(({ id }) => id === 'town-hospital-laboratory')!;
    const nurses = hospital.rooms.find(({ id }) => id === 'town-hospital-nurses')!;
    expect(surgery.props.map(({ kind }) => kind)).toEqual(['clinicBed', 'computer']);
    expect(lab.props.map(({ kind }) => kind)).toEqual(['labBench', 'wardrobe']);
    expect(nurses.props.map(({ kind }) => kind)).toEqual(['computer', 'officeChair', 'wardrobe']);

    function approach(id: string, target: InteractionTarget, targets: readonly InteractionTarget[]) {
      const { bounds, doorway } = interior.rooms.find(room => room.id === id)!;
      const points = reachablePoints(bounds, doorway, world.walls);
      const pose = points.map(point => aimAt(point, target, targets, world.walls)).find(Boolean)!;
      expect(pose, target.id).toBeDefined();
      Object.assign(world.player, pose);
      world.yaw = pose.yaw;
      expect(currentTarget(world)).toBe(target);
    }
    function interact() {
      step(world, { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 }, 0.5);
    }

    const [bed] = surgery.places;
    approach(surgery.id, bed, surgery.places);
    expect(actionLabel(bed, world)).toBe('Лечь');
    interact();
    expect(world.player.rest).toBe(bed);
    interact();
    expect(world.player.rest).toBeUndefined();

    const [cabinet] = lab.cabinets;
    expect(cabinet.targets.map(({ kind }) => kind)).toEqual(['cupboard', 'drawer']);
    for (const target of cabinet.targets) {
      approach(lab.id, target, cabinet.targets);
      interact();
      expect(target.progress).toBe(1);
      interact();
      expect(target.progress).toBe(0);
    }
  });

  it('в кинозале можно взять попкорн, сесть перед экраном, встать и вернуть попкорн', () => {
    const world = createWorld('island');
    const plaza = world.publicFurnished.find(({ building }) => building.id === 'town-plaza')!;
    const cinema = plaza.rooms.find(({ id }) => id === 'town-plaza-cinema')!;
    const interior = publicInteriors.find(({ building }) => building === plaza.building)!;
    const { bounds, doorway } = interior.rooms.find(({ id }) => id === cinema.id)!;
    const walls = [...plaza.building.walls, ...interior.parts.filter(({ kind }) => kind !== 'floor' && kind !== 'finish')
      .map(({ bounds }) => bounds), ...plaza.colliders];
    const points = reachablePoints(bounds, doorway, walls);
    const [popcorn] = cinema.tables[0].items;
    const [seat] = cinema.places;
    const [screen, poster] = cinema.props;
    expect(screen.kind).toBe('cinemaScreen');
    expect(poster.kind).toBe('cinemaPoster');
    expect(cinema.places).toHaveLength(4);
    expect(cinema.places.every(({ x, z, yaw }) =>
      (screen.bounds.x - x) * Math.sin(yaw) + (screen.bounds.z - z) * Math.cos(yaw) > 0)).toBe(true);

    function approach(target: typeof seat | typeof popcorn) {
      const pose = points.map(point => aimAt(point, target, [popcorn, ...cinema.places], walls)).find(Boolean)!;
      Object.assign(world.player, pose);
      world.yaw = pose.yaw;
      expect(currentTarget(world)).toBe(target);
    }
    function interact() {
      step(world, { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 }, 1 / 60);
    }

    approach(popcorn);
    expect(actionLabel(popcorn, world)).toBe('Взять попкорн');
    interact();
    expect(world.player.held).toBe(popcorn);
    const mug = world.tables.flatMap(({ items }) => items).find(item => item.kind === 'mug')!;
    expect(actionLabel(mug, world)).toBe('Сначала верните попкорн');

    approach(seat);
    expect(actionLabel(seat, world)).toBe('Сесть');
    interact();
    expect(world.player.rest).toBe(seat);
    expect(actionLabel(seat, world)).toBe('Встать');
    interact();
    expect(world.player.rest).toBeUndefined();
    expect(world.player.held).toBe(popcorn);

    approach(popcorn);
    expect(actionLabel(popcorn, world)).toBe('Вернуть попкорн');
    interact();
    expect(world.player.held).toBeUndefined();
  });
});

function selects(point: Pose, target: InteractionTarget, targets: readonly InteractionTarget[], walls: readonly WallBox[]) {
  return aimAt(point, target, targets, walls) !== undefined;
}

function aimAt(point: Pose, target: InteractionTarget, targets: readonly InteractionTarget[], walls: readonly WallBox[]) {
  const yaw = Math.atan2(target.x - point.x, target.z - point.z);
  return [0, -0.8, 0.8].map(turn => ({ ...point, yaw: yaw + turn }))
    .find(pose => findInteraction(pose, targets, walls) === target);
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
