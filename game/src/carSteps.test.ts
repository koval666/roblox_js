import { expect, test } from 'vitest';
import { walkingObstacles } from './carSteps';
import { playerRadius } from './collision';
import { createWorld, step } from './game';
import { localBox } from './structures';
import { createVehicles, syncVehicle } from './vehicles';

const dt = 1 / 60;

function parking(id: string) {
  const world = createWorld();
  const car = world.vehicles.find(vehicle => vehicle.id === id)!;
  const { player } = world;
  const { width, depth, height, cabin } = car.model;
  Object.assign(car, { x: 27, y: 0, z: 31, yaw: 0.74 });
  syncVehicle(car);
  function place(x: number, z: number, y = 0) {
    const pos = localBox(car)(x, y, z, 0, 0, 0);
    Object.assign(player, { x: pos.x, y: pos.y, z: pos.z, grounded: true, verticalSpeed: 0 });
  }
  function move(x = 0, z = 0, jump = false) {
    world.yaw = car.yaw;
    step(world, { moveX: x, moveZ: z, look: 0, tilt: 0, interactions: 0, jump }, dt);
  }
  function land(x = 0, z = 0) {
    for (let i = 0; i < 90 && !player.grounded; i++) move(x, z);
    expect(player).toMatchObject({ grounded: true, verticalSpeed: 0 });
  }
  return { car, world, player, width, depth, height, cabin, place, move, land };
}

const ids = createVehicles().map(car => car.id);

test.each(ids)('%s — прыжок на капот и второй прыжок к крыше на доступной высоте', id => {
  const { car, player, depth, cabin, height, place, move, land } = parking(id);
  function jumpTo(z: number) {
    for (let i = 0; i < 60; i++) {
      const along = (player.x - car.x) * Math.sin(car.yaw) + (player.z - car.z) * Math.cos(car.yaw);
      move(0, along > z ? -1 : 0, i === 0);
      if (player.grounded) break;
    }
    expect(player.grounded).toBe(true);
  }
  place(0, depth / 2 + playerRadius + 0.01);
  jumpTo((depth / 2 + cabin.frontBase) / 2);
  expect(player.y).toBeCloseTo(cabin.beltHeight);
  for (let i = 0; i < 20; i++) move();
  expect(player.y).toBeCloseTo(cabin.beltHeight);
  for (let i = 0; i < 30; i++) move(0, -1);
  expect(player.y).toBeCloseTo(cabin.beltHeight);
  jumpTo(0);
  if (id === 'van-west') {
    expect(player.y).toBeCloseTo(cabin.beltHeight);
    return;
  }
  expect(player.y).toBeCloseTo(height);
  for (let i = 0; i < 15; i++) move();
  expect(player.y).toBeCloseTo(height);
  for (let i = 0; i < 6; i++) {
    move(1, 0);
    expect(player.y).toBeCloseTo(height);
    expect(player.grounded).toBe(true);
  }
  for (let i = 0; i < 60; i++) move(1, 0);
  land();
  expect(player.y).toBe(0);
});

test.each(ids)('%s — пешком нельзя пройти через борт, с крыши можно спрыгнуть', id => {
  const { car, player, width, height, place, move, land } = parking(id);
  place(width / 2 + 1, 0);
  for (let i = 0; i < 60; i++) move(-1, 0);
  expect(Math.hypot(player.x - car.x, player.z - car.z)).toBeCloseTo(width / 2 + playerRadius);
  expect(player.y).toBe(0);
  place(0, 0, height);
  move(1, 0, true);
  land(1, 0);
  expect(player.y).toBe(0);
});

test.each(ids)('%s — за краем капота можно остановиться, упасть и отойти', id => {
  const { car, player, depth, cabin, place, move, land } = parking(id);
  place(0, depth / 2 - 0.02, cabin.beltHeight);
  move(0, 1);
  expect(player.grounded).toBe(false);
  land();
  expect(player.y).toBe(0);
  for (let i = 0; i < 30; i++) move(0, 1);
  expect(Math.hypot(player.x - car.x, player.z - car.z)).toBeGreaterThan(depth / 2 + 1);
});

test.each(ids)('%s — после схода с крыши герой опирается на капот, подняться пешком нельзя', id => {
  const { car, player, depth, cabin, height, place, move } = parking(id);
  place(0, 0, height);
  const steps = Math.round((depth / 2 + cabin.frontBase) / 2 / (4 * dt));
  for (let i = 0; i < steps; i++) move(0, 1);
  for (let i = 0; i < 30; i++) move();
  expect(player.y).toBeCloseTo(cabin.beltHeight);
  expect(player.grounded).toBe(true);
  for (let i = 0; i < steps; i++) move(0, -1);
  expect(player.y).toBeCloseTo(cabin.beltHeight);
  expect(Math.hypot(player.x - car.x, player.z - car.z)).toBeCloseTo(cabin.frontBase);
});

test.each(ids)('%s — косой прыжок на капот не упирается в невидимую стену', id => {
  const { player, depth, cabin, place, move, land } = parking(id);
  place(-0.65, depth / 2 + playerRadius + 0.01);
  move(0.25, -0.96, true);
  land(0.25, -0.96);
  expect(player.y).toBeCloseTo(cabin.beltHeight);
});

test.each(ids)('%s — при остановке на спуске ноги не проникают сквозь стекло', id => {
  const { car, player, cabin, height, place, move, land } = parking(id);
  const middle = (cabin.frontBase + cabin.frontRoof) / 2;
  place(0, middle, height);
  move();
  land();
  expect(player.y).toBeCloseTo((height + cabin.beltHeight) / 2);
  for (let i = 0; i < 30; i++) move(0, -1);
  expect(Math.hypot(player.x - car.x, player.z - car.z)).toBeCloseTo(middle);
});

test('на багажник седана можно запрыгнуть сзади вплоть до заднего стекла', () => {
  const { car, player, depth, cabin, place, move, land } = parking('sedan-east');
  place(0, -depth / 2 - playerRadius - 0.01);
  move(0, 1, true);
  land(0, 1);
  for (let i = 0; i < 15; i++) move(0, 1);
  expect(player.y).toBeCloseTo(cabin.beltHeight);
  expect(Math.hypot(player.x - car.x, player.z - car.z)).toBeCloseTo(-cabin.rearBase);
});

test('после новой парковки опор на прежнем месте нет, у камеры остаётся цельная машина', () => {
  const { car, player, world, height, place, move, land } = parking('van-west');
  const { walls, surfaces } = world;
  place(0, 0, height);
  const near = walkingObstacles(world, 4 * dt);
  expect(near.walls).not.toContain(car.collider);
  expect(walls).toContain(car.collider);
  expect(surfaces).not.toContain(car.collider);
  Object.assign(car, { x: 17, y: 0.08, z: 19, yaw: -1.3 });
  syncVehicle(car);
  const far = walkingObstacles(world, 4 * dt);
  expect(far.walls).toBe(walls);
  expect(far.surfaces).toBe(surfaces);
  move();
  land();
  expect(player.y).toBe(0);
  place(0, 0, height);
  for (let i = 0; i < 30; i++) move();
  expect(player.y).toBeCloseTo(height + car.y);
});
