import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { buildAvatar } from './avatar';
import { movePlayer } from './collision';
import { toggleDoor, updateDoor } from './doors';
import { createWorld, currentTarget, step } from './game';
import { findInteraction } from './interaction';
import { loadMap, type House } from './map';
import { createRestPlaces, endRest, startRest } from './rest';
import { buildRestPlaces } from './restView';
import { houseCeiling, houseFloor, houseWalls, type WallBox } from './structures';
import { createView } from './view';

const house = loadMap().objects.find((object): object is House => object.type === 'house' && object.id === 'peach')!;
const [chair, bed] = createRestPlaces(house);
const room = [...houseWalls(house), houseFloor(house), houseCeiling(house)];

test('к стулу можно подойти от входа, а после вставания пройти обратно', () => {
  const walls = [...room, chair.collider];
  const entrance = { x: house.x, y: chair.collider.y, z: house.z - 1.8, yaw: 0 };
  const middle = { ...entrance, ...movePlayer(entrance, 0, 2.78, walls) };
  const player = { ...middle, ...movePlayer(middle, chair.x - middle.x, 0, walls) };
  expect(player.x).toBeCloseTo(chair.x);
  expect(findInteraction(player, [chair], walls)).toBe(chair);

  startRest(player, chair);
  expect(player).toEqual({ x: chair.x, y: chair.collider.y, z: chair.z, yaw: chair.yaw });
  expect(endRest(player, chair, walls)).toBe(true);
  expect(player.z).toBeLessThan(chair.z - chair.collider.depth / 2);
  const returned = movePlayer(player, middle.x - player.x, 0, walls);
  expect(returned.x).toBeCloseTo(middle.x);
});

test('стул использует боковой выход при занятом проходе и сохраняет позу, если встать негде', () => {
  const front: WallBox = { ...chair.collider, z: chair.z - 1.1, width: 0.1, depth: 0.1 };
  const side: WallBox = { ...front, x: chair.x - 1.2, z: chair.z };
  const walls = [...room, chair.collider, front];
  const player = { x: 0, y: 0, z: 0, yaw: 0 };
  startRest(player, chair);
  expect(endRest(player, chair, walls)).toBe(true);
  expect(player.x).toBeLessThan(chair.x - chair.collider.width / 2);

  startRest(player, chair);
  const sitting = { ...player };
  expect(endRest(player, chair, [...walls, side])).toBe(false);
  expect(player).toEqual(sitting);
});

test('модель стула совпадает с положением коллайдера в повёрнутом доме', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const [chair] = createRestPlaces({ ...house, yaw: Math.PI / 4 });
    buildRestPlaces(scene, [chair]);
    const model = scene.getTransformNodeByName(chair.id)!;
    expect(model.position.asArray()).toEqual([chair.collider.x, chair.collider.y, chair.collider.z]);
    expect(model.rotation.y).toBe(chair.yaw);
    const seat = scene.getMeshByName(`${chair.id}-seat`)!;
    seat.computeWorldMatrix(true);
    expect(seat.getBoundingInfo().boundingBox.maximumWorld.y).toBeCloseTo(chair.collider.y + chair.surfaceHeight);
  } finally {
    engine.dispose();
  }
});

test('кровать доступна из середины комнаты, выход сбоку возвращает на пол', () => {
  const walls = [...room, chair.collider, bed.collider];
  const player = { x: house.x, y: bed.collider.y, z: bed.z, yaw: -Math.PI / 2 };
  expect(findInteraction(player, [bed], walls)).toBeUndefined();
  Object.assign(player, movePlayer(player, -1.45, 0, walls));
  expect(findInteraction(player, [bed], walls)).toBe(bed);
  expect(findInteraction({ ...player, x: house.x - house.width / 2 - 0.25, yaw: Math.PI / 2 }, [bed], walls)).toBeUndefined();

  startRest(player, bed);
  expect(endRest(player, bed, walls)).toBe(true);
  expect(player.y).toBeCloseTo(bed.collider.y);
  expect(player.x).toBeGreaterThan(bed.x + bed.collider.width / 2);
  const middle = movePlayer(player, house.x - player.x, 0, walls);
  expect(middle.x).toBeCloseTo(house.x);
});

test('в повёрнутом доме аватар лежит вдоль кровати головой на подушке и снова выпрямляется', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const [, bed] = createRestPlaces({ ...house, yaw: Math.PI / 4 });
    buildRestPlaces(scene, [bed]);
    const syncAvatar = buildAvatar(scene, name => new StandardMaterial(name, scene));
    const player = { x: 0, y: 0, z: 0, yaw: 0, walkDistance: 0, held: undefined };
    startRest(player, bed);
    syncAvatar({ ...player, rest: bed });

    const head = scene.getMeshByName('head')!;
    const shoe = scene.getMeshByName('shoe')!;
    const pillow = scene.getMeshByName(`${bed.id}-pillow`)!;
    for (const mesh of [head, shoe, pillow]) mesh.computeWorldMatrix(true);
    const headPosition = head.getAbsolutePosition();
    const pillowPosition = pillow.getAbsolutePosition();
    expect(Math.hypot(headPosition.x - pillowPosition.x, headPosition.z - pillowPosition.z)).toBeLessThan(0.12);
    expect(headPosition.y).toBeGreaterThan(pillowPosition.y);
    expect(headPosition.y).toBeCloseTo(shoe.getAbsolutePosition().y, 1);
    const forward = new Vector3(Math.sin(bed.yaw), 0, Math.cos(bed.yaw));
    expect(Vector3.Dot(shoe.getAbsolutePosition().subtract(headPosition).normalize(), forward)).toBeCloseTo(1, 1);

    syncAvatar({ ...player, rest: undefined });
    head.computeWorldMatrix(true);
    shoe.computeWorldMatrix(true);
    expect(head.getAbsolutePosition().y - shoe.getAbsolutePosition().y).toBeGreaterThan(1);
  } finally {
    engine.dispose();
  }
});

const use = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 1 };

test.each(['chair', 'bed'] as const)('%s — удержание ходьбы сохраняет позу, после вставания движение возобновляется', kind => {
  const world = createWorld();
  const place = world.places.find(place => place.kind === kind)!;
  const approach = kind === 'chair' ? { x: place.x, z: place.z - 1.3, yaw: 0 }
    : { x: place.x + 1.5, z: place.z, yaw: -Math.PI / 2 };
  Object.assign(world.player, approach, { y: place.collider.y });
  world.yaw = approach.yaw;
  expect(currentTarget(world)).toBe(place);

  step(world, use, 1 / 60);
  expect(world.player.rest).toBe(place);
  const resting = { ...world.player };
  const move = { ...use, interactions: 0, moveZ: -1 };
  step(world, move, 0.2);
  expect(world.player).toEqual(resting);

  step(world, use, 1 / 60);
  expect(world.player.rest).toBeUndefined();
  const standing = { ...world.player };
  step(world, move, 0.2);
  expect(Math.hypot(world.player.x - standing.x, world.player.z - standing.z)).toBeCloseTo(0.8);
});

test('камера у кровати остаётся в комнате при полном обороте и открытом входе', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld();
    const { scene, sync } = createView(engine, world);
    const bed = world.places.find(place => place.kind === 'bed')!;
    const door = world.doors.find(door => door.id === house.id)!;
    startRest(world.player, bed);
    world.player.rest = bed;
    toggleDoor(door, world.player);
    updateDoor(door, world.player, 1);
    expect(door.progress).toBe(1);
    const camera = scene.activeCamera!;

    for (const pitch of [-0.08, 0.22, 1.25]) {
      world.pitch = pitch;
      for (let angle = 0; angle < 48; angle++) {
        world.yaw = angle * Math.PI / 24;
        sync();
        expect(Math.abs(camera.position.x - house.x)).toBeLessThan(house.width / 2);
        expect(Math.abs(camera.position.z - house.z)).toBeLessThan(house.depth / 2);
        expect(camera.position.y).toBeGreaterThan(house.y);
        expect(camera.position.y).toBeLessThan(house.y + house.height);
      }
    }
  } finally {
    engine.dispose();
  }
});
