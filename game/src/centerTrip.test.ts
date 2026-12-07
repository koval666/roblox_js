import { expect, test } from 'vitest';
import { blockBuildings } from './blocks';
import { createWorld, currentTarget, step, type Actions } from './game';
import { depart, stations } from './metro';
import { walkSpeed } from './swim';

test('B07: фонтан → магазин → фургон → Blackhawk → Downtown → фонтан без сброса мира', () => {
  const world = createWorld('island');
  const { player } = world;
  const van = world.vehicles.find(car => car.id === 'van-west')!;
  const [store] = blockBuildings.find(b => b.id === 'town-grocery')!.entrances;
  const blackhawk = stations.find(s => s.id === 'metro-blackhawk')!;
  const downtown = stations.find(s => s.id === 'metro-downtown')!;

  function play(seconds: number, action: Partial<Actions> = {}) {
    step(world, { moveX: 0, moveZ: 0, interactions: 0, look: 0, tilt: 0, ...action }, seconds);
  }

  function go(x: number, z: number, run = false) {
    const dx = x - player.x, dz = z - player.z;
    const leg = `(${player.x}, ${player.z}) → (${x}, ${z})`;
    play(Math.hypot(dx, dz) / (run ? 7 : walkSpeed), {
      look: Math.atan2(dx, dz) - world.yaw, moveZ: 1, run,
    });
    expect(player.x, leg).toBeCloseTo(x);
    expect(player.z, leg).toBeCloseTo(z);
    expect(world.resets, leg).toBe(0);
  }

  function use(target: { id: string; x: number; z: number }) {
    play(0, { look: Math.atan2(target.x - player.x, target.z - player.z) - world.yaw });
    expect(currentTarget(world)?.id).toBe(target.id);
    play(0.5, { interactions: 1 });
  }

  go(4, -8.75);
  go(34.25, -8.75, true);
  go(34.25, store.approach.z);
  go(store.approach.x, store.approach.z);
  use({ ...store.at, id: store.id });
  const sales = world.publicFurnished.find(group => group.building.id === 'town-grocery')!.rooms[0];
  const bakery = sales.props.find(prop => prop.kind === 'bakery')!.bounds;
  const butcher = sales.props.find(prop => prop.kind === 'butcher')!.bounds;
  // Сначала проходим за край открытой створки, затем поворачиваем к витринам.
  const aisleX = store.at.x + store.width + 0.8;
  go(aisleX, store.at.z);
  go(aisleX, bakery.z - 1.2);
  go(bakery.x, bakery.z - 1.2);
  go(butcher.x, butcher.z - 1.2);
  go(aisleX, butcher.z - 1.2);
  go(aisleX, store.at.z);
  go(34.25, store.at.z);
  go(26, store.at.z);
  go(26, van.z, true);
  go(van.x + 2, van.z);
  use(van);
  expect(world.driving).toBe(van);

  // Продолжаем держать газ во время торможения кнопкой выхода.
  play(3, { moveZ: 1 });
  expect(van.speed).toBeGreaterThan(10);
  play(1 / 60, { moveZ: 1, interactions: 1, exitHeld: true });
  play(1.5, { moveZ: 1, exitHeld: true });
  expect(world.driving).toBeUndefined();
  expect(van.speed).toBe(0);
  expect(van.z).toBeGreaterThan(48);
  const parked = { x: van.x, z: van.z, yaw: van.yaw };

  go(19.75, player.z);
  go(19.75, 58);
  go(blackhawk.exits[0].x, 58, true);
  go(blackhawk.exits[0].x, blackhawk.exits[0].z);
  use(blackhawk.down);
  go(blackhawk.x, blackhawk.z + 2);
  use(blackhawk.seats[0]);
  expect(player.rest).toBe(blackhawk.seats[0]);
  depart(world, downtown.id);
  play(3);
  expect(world.metro.arrived).toBe(true);
  use(downtown.seats[0]);
  go(downtown.x, downtown.z - 4.4);
  use(downtown.up);
  expect(world.metro.station).toBeUndefined();
  go(downtown.x, -8.75);
  go(4, -8.75);
  go(world.map.spawn.x, world.map.spawn.z);
  expect(world.doors.find(d => d.id === store.id)?.progress).toBe(1);
  expect(van).toMatchObject(parked);
});
