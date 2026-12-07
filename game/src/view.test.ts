import { toggleDoor, updateDoor } from './doors';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { expect, test } from 'vitest';
import { playerHeight } from './collision';
import { createWorld, resetPlayer, step } from './game';
import { createInput } from './input';
import { createView } from './view';

test('подошвы стоят на высоте появления, камера следует за персонажем', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld();
    const { scene, sync } = createView(engine, world);
    const avatar = scene.getTransformNodeByName('player')!;
    const soles = scene.meshes.filter(mesh => mesh.name === 'sole');
    expect(soles).toHaveLength(2);
    for (const sole of soles) {
      sole.computeWorldMatrix(true);
      expect(sole.getBoundingInfo().boundingBox.minimumWorld.y).toBeCloseTo(world.map.spawn.y);
    }
    for (const angle of [0, Math.PI / 2]) {
      world.yaw += angle;
      world.player.x += 2;
      sync();
      expect(avatar.position.x).toBe(world.player.x);
      const camera = scene.activeCamera!;
      const direction = avatar.position.add(Vector3.Up()).subtract(camera.position).normalize();
      expect(Vector3.Dot(camera.getDirection(Vector3.Forward()), direction)).toBeCloseTo(1);
    }
  } finally {
    engine.dispose();
  }
});

test('камера делает полный оборот и сохраняет дистанцию на обоих пределах наклона', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld();
    const input = createInput();
    const { scene, sync } = createView(engine, world);
    const camera = scene.activeCamera!;
    const { x, y, z } = world.player;
    const target = new Vector3(x, y + 1, z);
    const distance = Vector3.Distance(camera.position, target);
    const startHeight = camera.position.y;
    let heading = world.yaw;
    for (const tilt of [100, 100, -100, -100]) {
      heading += Math.PI / 2;
      input.orbit(Math.PI / 2, tilt);
      step(world, input.consume(), 1 / 60);
      sync();
      expect(camera.position.y).toBeGreaterThan(y);
      if (tilt > 0) expect(camera.position.y).toBeGreaterThan(startHeight);
      else expect(camera.position.y).toBeLessThan(startHeight);
      expect(Vector3.Distance(camera.position, target)).toBeCloseTo(distance);
      const direction = camera.getDirection(Vector3.Forward());
      expect(Vector3.Dot(direction, target.subtract(camera.position).normalize())).toBeCloseTo(1);
      const forward = new Vector3(Math.sin(heading), 0, Math.cos(heading));
      expect(Vector3.Dot(direction, forward)).toBeGreaterThan(0.25);
    }
  } finally {
    engine.dispose();
  }
});

test('в комнате камера остаётся перед стеной и потолком, сквозь проём отдаляется', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld();
    const { scene, sync } = createView(engine, world);
    const camera = scene.activeCamera!;
    const avatar = scene.getTransformNodeByName('player')!;
    for (const house of world.map.objects) {
      if (house.type !== 'house') continue;
      const { x, y, z, yaw, width, height, wallThickness } = house;
      Object.assign(world.player, { x, y, z });
      world.pitch = 0;
      world.yaw = yaw + Math.PI / 2;
      sync();
      const target = new Vector3(x, y + 1, z);
      // В одноэтажном доме между центром и левой стеной теперь стоит кровать.
      const bed = world.places.find(place => place.kind === 'bed' && place.id.startsWith(house.id + '-'));
      const side = bed ? Math.abs(bed.x - x) - bed.collider.width / 2 : width / 2 - wallThickness;
      expect(Vector3.Distance(camera.position, target)).toBeCloseTo(side - 0.2);
      world.player.x -= (side - 0.61) * Math.cos(yaw);
      world.player.z += (side - 0.61) * Math.sin(yaw);
      sync();
      expect(avatar.isEnabled()).toBe(false);
      Object.assign(world.player, { x, z });
      world.pitch = 1.25;
      sync();
      const ceiling = house.floors === 2 ? height / 2 - 0.16 : height;
      expect(camera.position.y).toBeCloseTo(y + ceiling - 0.2);
      expect(avatar.isEnabled()).toBe(true);
      world.pitch = 0;
      world.yaw = yaw;
      sync();
      expect(Vector3.Distance(camera.position, target)).toBeLessThan(house.depth / 2);
      const door = world.doors.find(candidate => candidate.id === house.id)!;
      toggleDoor(door, world.player);
      updateDoor(door, world.player, 0.5);
      sync();
      expect(Vector3.Distance(camera.position, target)).toBeCloseTo(8.2);
    }
  } finally {
    engine.dispose();
  }
});

test('повороты на 90° и 180° занимают 0,1 и 0,2 с при 30, 60 и 120 кадрах/с', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld();
    const { scene, sync } = createView(engine, world);
    const avatar = scene.getTransformNodeByName('player')!;
    for (const fps of [30, 60, 120]) {
      for (const target of [Math.PI / 2, Math.PI]) {
        resetPlayer(world);
        sync(undefined, 0);
        expect(avatar.rotation.y).toBe(0);
        world.player.yaw = target;
        const frames = fps * (target === Math.PI ? 0.2 : 0.1);
        for (let frame = 1; frame <= frames + 1; frame++) {
          sync(undefined, 1 / fps);
          expect(avatar.rotation.y).toBeCloseTo(target * Math.min(frame / frames, 1));
        }
      }
    }
  } finally {
    engine.dispose();
  }
});

test('на границе ±180° тело идёт короткой дугой и меняет направление с текущего угла', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld();
    const degree = Math.PI / 180;
    world.player.yaw = 170 * degree;
    const { scene, sync } = createView(engine, world);
    const avatar = scene.getTransformNodeByName('player')!;
    world.player.yaw = -170 * degree;
    sync(undefined, 1 / 60);
    expect(avatar.rotation.y / degree).toBeCloseTo(185);
    world.player.yaw = 140 * degree;
    sync(undefined, 1 / 60);
    expect(avatar.rotation.y / degree).toBeCloseTo(170);
    sync(undefined, 1 / 20);
    expect(avatar.rotation.y / degree).toBeCloseTo(140);
  } finally {
    engine.dispose();
  }
});

test('клавиатура, стик и камера реагируют сразу, после остановки тело плавно завершает поворот', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld();
    const input = createInput();
    const { scene, sync } = createView(engine, world);
    const avatar = scene.getTransformNodeByName('player')!;
    function frame() {
      step(world, input.consume(), 1 / 60);
      sync(undefined, 1 / 60);
    }
    input.press('KeyD');
    frame();
    expect(avatar.position.x).toBeGreaterThan(world.map.spawn.x);
    expect(world.player.yaw).toBeCloseTo(Math.PI / 2);
    expect(avatar.rotation.y).toBeCloseTo(Math.PI / 12);
    input.release('KeyD');
    input.setStick(-1, 0);
    frame();
    expect(avatar.position.x).toBeCloseTo(world.map.spawn.x);
    expect(world.player.yaw).toBeCloseTo(-Math.PI / 2);
    expect(avatar.rotation.y).toBeCloseTo(0);
    input.setStick(0, 0);
    input.orbit(Math.PI / 2);
    frame();
    expect(scene.activeCamera!.position.z).toBeCloseTo(world.player.z);
    expect(avatar.rotation.y).toBeCloseTo(-Math.PI / 12);
    for (let i = 0; i < 5; i++) frame();
    expect(avatar.rotation.y).toBeCloseTo(-Math.PI / 2);
  } finally {
    engine.dispose();
  }
});

test('в прыжке колени сгибаются плавно, предмет остаётся в руке, тень возвращается на земле', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld();
    const { scene, sync } = createView(engine, world);
    const knee = scene.getTransformNodeByName('leftKnee')!;
    const arm = scene.getTransformNodeByName('rightArm')!;
    const shade = scene.getMeshByName('shade')!;
    const avatar = scene.getTransformNodeByName('player')!;
    const [book] = world.tables[0].items;
    world.player.held = book;
    world.player.grounded = false;
    world.player.y += 0.5;
    sync(undefined, 0.05);
    const bend = knee.rotation.x;
    expect(bend).toBeGreaterThan(0);
    expect(shade.isEnabled()).toBe(false);
    sync(undefined, 0.05);
    expect(knee.rotation.x).toBeGreaterThan(bend);
    expect(scene.getTransformNodeByName(book.id)!.parent).toBe(arm);
    expect(arm.rotation.x).toBeCloseTo(-Math.PI / 2);
    for (const mesh of avatar.getChildMeshes()) {
      mesh.computeWorldMatrix(true);
      expect(mesh.getBoundingInfo().boundingBox.maximumWorld.y).toBeLessThanOrEqual(world.player.y + playerHeight);
    }
    world.player.grounded = true;
    world.player.y = world.map.spawn.y;
    sync(undefined, 0.05);
    expect(shade.isEnabled()).toBe(true);
    expect(knee.rotation.x).toBeCloseTo(bend);
    sync(undefined, 0.05);
    expect(knee.rotation.x).toBeCloseTo(0);
  } finally {
    engine.dispose();
  }
});

test('руки и ноги двигаются попарно и останавливаются даже при повороте камеры', () => {
  const engine = new NullEngine();
  try {
    const world = createWorld();
    const input = createInput();
    const { scene, sync } = createView(engine, world);
    const leg = scene.getTransformNodeByName('leftLeg')!;
    const other = scene.getTransformNodeByName('rightLeg')!;
    const arm = scene.getTransformNodeByName('leftArm')!;
    input.press('KeyD');
    step(world, input.consume(), 0.125);
    sync(undefined, 0.125);
    const yaw = world.player.yaw;
    expect(scene.getTransformNodeByName('player')!.rotation.y).toBeCloseTo(yaw);
    expect(Math.abs(leg.rotation.x)).toBeGreaterThan(0.1);
    expect(other.rotation.x).toBeCloseTo(-leg.rotation.x);
    expect(arm.rotation.x).toBeCloseTo(-leg.rotation.x);
    input.release('KeyD');
    input.orbit(1);
    step(world, input.consume(), 0.125);
    sync();
    expect(world.player.yaw).toBe(yaw);
    expect(leg.rotation.x).toBeCloseTo(0);
    expect(other.rotation.x).toBeCloseTo(0);
    expect(arm.rotation.x).toBeCloseTo(0);
  } finally {
    engine.dispose();
  }
});
