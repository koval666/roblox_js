import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { expect, test } from 'vitest';
import { blockBuildings } from './blocks';
import { segmentFraction, walk } from './collision';
import { enterCar } from './driving';
import { createWorld, currentTarget, step } from './game';
import { boardingDoor, boardingFoot, cabinFloor, galleyCart, planeBox, planeSeats } from './plane';
import { localBox } from './structures';
import { syncVehicle } from './vehicles';
import { createView } from './view';

test('у передней стенки салона герой не закрывает обзор и снова виден на перроне', () => {
  const world = createWorld('island');
  const engine = new NullEngine();
  try {
    const { scene, sync } = createView(engine, world);
    const avatar = scene.getTransformNodeByName('player')!;
    const atDoor = planeBox(0, cabinFloor, boardingDoor.z, 0, 0, 0);
    Object.assign(world.player, { x: atDoor.x, y: atDoor.y, z: atDoor.z });
    world.yaw = Math.PI;
    world.pitch = 0.14;
    sync();
    expect(avatar.isEnabled()).toBe(false);
    Object.assign(world.player, { x: -32, y: 0, z: -104 });
    world.yaw = -2;
    sync();
    expect(avatar.isEnabled()).toBe(true);
  } finally {
    engine.dispose();
  }
});

const zeroInput = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 };
const terminal = blockBuildings.find(building => building.id === 'airport-terminal')!;

test.each(terminal.entrances)('от Jett’s через $id можно пройти к кухне самолёта и вернуться', entrance => {
  const world = createWorld('island');
  const gate = terminal.rearEntrance!;
  const box = localBox(terminal);
  const inTerminal = (x: number, z: number) => box(x, 0.01, z, 0, 0, 0);
  const aboard = (x: number, z: number) => planeBox(x, cabinFloor, z, 0, 0, 0);

  function go(to: { x: number; y: number; z: number }, route: string) {
    const { player, walls, surfaces } = world;
    const dx = to.x - player.x;
    const dz = to.z - player.z;
    const walked = walk(player, dx, dz, walls, surfaces, Math.hypot(dx, dz) / 3.3);
    expect(walked.x, route).toBeCloseTo(to.x);
    expect(walked.z, route).toBeCloseTo(to.z);
    expect(walked.y, route).toBeCloseTo(to.y);
    expect(walked.grounded, route).toBe(true);
    Object.assign(player, walked);
  }

  function open(id: string) {
    const door = world.doors.find(candidate => candidate.id === id)!;
    world.yaw = Math.atan2(door.x - world.player.x, door.z - world.player.z);
    expect(currentTarget(world), id).toBe(door);
    step(world, zeroInput, 0.5);
    expect(door.progress, id).toBe(1);
  }

  const jettsSidewalk = { x: 19.75, y: 0, z: -46 };
  const approach = [{ x: jettsSidewalk.x, y: 0, z: -74 },
    { x: jettsSidewalk.x, y: 0, z: entrance.approach.z }, entrance.approach];
  Object.assign(world.player, jettsSidewalk);
  for (const to of approach) go(to, 'от тротуара Jett’s к двери терминала');
  open(entrance.id);
  const checkpoint = [inTerminal(entrance.offset, -6.4), inTerminal(entrance.offset, -4.5),
    inTerminal(0, -4.5), inTerminal(0, 5.35),
    inTerminal(gate.offset, 5.35), inTerminal(gate.offset, 6.4)];
  for (const to of checkpoint) go(to, 'регистрация, досмотр и зал посадки');
  open(gate.id);
  const apron = [gate.approach, { x: -20.5, y: 0, z: gate.approach.z }, { x: -28.2, y: 0, z: -105 },
    planeBox(boardingFoot - 0.8, 0, boardingDoor.z, 0, 0, 0)];
  for (const to of apron) go(to, 'с выхода на перрон к трапу');

  const landing = aboard(-3.65, boardingDoor.z);
  const entry = aboard(0, boardingDoor.z);
  go(landing, 'вверх по трапу');
  const blocked = walk(world.player, entry.x - landing.x, 0, world.walls, world.surfaces, 1);
  expect(blocked.x).toBeGreaterThan(entry.x + 1.8);
  open('airport-plane-boarding');
  go(entry, 'через дверь самолёта');
  expect(segmentFraction({ ...landing, y: cabinFloor + 1.15 }, { ...entry, y: cabinFloor + 1.47 }, world.walls, 0.2)).toBe(1);

  for (const seat of planeSeats) {
    go({ x: entry.x, y: cabinFloor, z: seat.z }, 'к ряду кресел');
    world.yaw = Math.atan2(seat.x - entry.x, 0);
    expect(currentTarget(world), seat.id).toBe(seat);
    step(world, zeroInput, 0);
    expect(world.player.rest, seat.id).toBe(seat);
    step(world, zeroInput, 0);
    expect(world.player.rest, seat.id).toBeUndefined();
    go({ x: entry.x, y: cabinFloor, z: world.player.z }, 'от кресла к проходу');
  }

  const kitchen = { x: entry.x, y: cabinFloor, z: galleyCart.z };
  go(kitchen, 'по салону к кухне');
  world.yaw = Math.atan2(galleyCart.x - kitchen.x, 0);
  const mug = world.tables.flatMap(set => set.items).find(item => item.id === 'airport-plane-galley-mug')!;
  expect(currentTarget(world)).toBe(mug);
  step(world, zeroInput, 0);
  expect(world.player.held).toBe(mug);
  step(world, zeroInput, 0);
  expect(world.player.held).toBeUndefined();

  go(entry, 'из кухни к двери');
  go(landing, 'на верхнюю площадку трапа');
  for (const to of [...apron].reverse()) go(to, 'по трапу и перрону обратно');
  for (const to of [...checkpoint].reverse()) go(to, 'назад через зал посадки и досмотр');
  const returnRoute = [jettsSidewalk, ...approach].reverse();
  for (const to of returnRoute) go(to, 'обратно из терминала к Jett’s');
});

test('с перрона фургон целиком заезжает в ангар и сдаёт обратно на перрон', () => {
  const world = createWorld('island');
  const hangar = blockBuildings.find(building => building.id === 'airport-hangar')!;
  const [bay] = hangar.entrances;
  const van = world.vehicles.find(vehicle => vehicle.id === 'van-west')!;
  const drive = { ...zeroInput, interactions: 0, moveZ: 1 };
  const reverse = { ...drive, moveZ: -1 };

  Object.assign(van, localBox(bay.at)(0, 0, -3, 0, 0, 0));
  syncVehicle(van);
  enterCar(world, van);
  step(world, drive, 1.5);
  step(world, reverse, 0.75);
  expect(van.speed).toBeCloseTo(0);
  expect(van.x - van.model.depth / 2).toBeGreaterThan(bay.at.x);

  step(world, reverse, 2.5);
  step(world, drive, 0.5);
  expect(van.speed).toBeCloseTo(0);
  expect(van.x + van.model.depth / 2).toBeLessThan(bay.at.x);
  expect(van.z).toBeCloseTo(bay.at.z);
  expect(world.resets).toBe(0);
});
