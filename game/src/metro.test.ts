import { expect, test } from 'vitest';
import { createWorld, currentTarget, resetPlayer, step, type World } from './game';
import { depart, stations } from './metro';

const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
const use = { ...idle, interactions: 1 };
const tick = 1 / 60;

function forward(world: World, meters: number) {
  for (let i = 0; i < Math.round(meters * 15); i++) step(world, { ...idle, moveZ: 1 }, tick);
}

function board(world: World, station: typeof stations[number]) {
  const entrance = station.exits[0];
  Object.assign(world.player, entrance);
  world.yaw = entrance.yaw - Math.PI;
  expect(currentTarget(world)?.id).toBe(station.down.id);
  step(world, use, tick);
  expect(world.metro.station).toBe(station);
  forward(world, 5);
  expect(currentTarget(world)).toBe(station.seats[0]);
  step(world, use, tick);
  expect(world.player.rest).toBe(station.seats[0]);
}

function leave(world: World, station: typeof stations[number]) {
  step(world, use, tick);
  expect(world.player.rest).toBeUndefined();
  forward(world, 6.4);
  expect(currentTarget(world)?.id).toBe(station.up.id);
  step(world, use, tick);
  expect(world.metro.station).toBeUndefined();
  expect(world.player).toMatchObject(station.exits[0]);
  expect(world.resets).toBe(0);
}

for (const from of stations) for (const to of stations) {
  if (from === to) continue;
  test('метро ' + from.name + ' → ' + to.name + ' от улицы до улицы', () => {
    const world = createWorld('island');
    const item = world.tables[0].items[0];
    world.player.held = item;
    board(world, from);
    depart(world, from.id);
    expect(world.metro.ride).toBeUndefined();
    depart(world, to.id);
    expect(currentTarget(world)).toBeUndefined();
    depart(world, stations.find(s => s !== from && s !== to)!.id);
    for (let i = 0; i < 180; i++) {
      step(world, { ...use, moveZ: 1, jump: true }, tick);
      expect(world.player.rest).toBeDefined();
    }
    expect(world.metro.ride).toBeUndefined();
    expect(world.metro.arrived).toBe(true);
    expect(world.player.rest).toBe(to.seats[0]);
    leave(world, to);
    expect(world.player.held).toBe(item);
    const before = world.player.z;
    forward(world, 0.6);
    expect(Math.abs(world.player.z - before)).toBeGreaterThan(0.5);
  });
}

test('четыре станции, отмена выбора и возврат к фонтану в пути', () => {
  expect(new Set(stations.map(s => s.id)).size).toBe(4);
  const world = createWorld('island');
  board(world, stations[0]);
  leave(world, stations[0]);
  board(world, stations[0]);
  depart(world, stations[1].id);
  step(world, idle, 1.8);
  resetPlayer(world);
  step(world, idle, 2);
  expect(world.player).toMatchObject(world.map.spawn);
  expect(world.metro).toEqual({});
  expect(world.player.rest).toBeUndefined();
});
