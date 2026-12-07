import { Ray } from '@babylonjs/core/Culling/ray';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { blockBuildings } from './blocks';
import { buildBlocks } from './blocksView';
import { createDoor, updateDoor } from './doors';
import { buildDoors } from './doorView';
import { signs } from './junctions';
import { buildJunctions } from './junctionsView';
import { loadMap } from './map';
import { motelId } from './motel';
import { cabinSides, planeBox } from './plane';
import { createPublicDoors } from './publicDoors';
import { publicInteriors } from './publicRooms';
import { buildPublicRooms } from './publicRoomsView';
import { localBox, type WallBox } from './structures';
import { createVehicles } from './vehicles';
import { buildVehicles } from './vehicleView';

// Обычный pick возвращает только ближайший треугольник. Собираем все попадания,
// включая разные цвета внутри одного меша. Точки выбраны вне диагоналей граней.
function checkFace(scene: Scene, from: WallBox, direction: Vector3) {
  const ray = new Ray(new Vector3(from.x, from.y, from.z), direction, 1.5);
  const distances: number[] = [];
  for (const mesh of scene.meshes) {
    const world = mesh.getWorldMatrix();
    ray.intersectsMesh(mesh, false, (a, b, c) => {
      const hit = ray.intersectsTriangle(Vector3.TransformCoordinates(a, world),
        Vector3.TransformCoordinates(b, world), Vector3.TransformCoordinates(c, world));
      if (hit) distances.push(hit.distance);
      return false;
    });
  }
  const nearest = Math.min(...distances);
  expect(distances.filter(d => d - nearest < 0.001), JSON.stringify(ray.origin)).toHaveLength(1);
  return nearest;
}

const publicDoors = createPublicDoors();
test.each([
  createDoor(loadMap().objects.find(object => object.type === 'house')!),
  publicDoors.find(door => door.finish === 'storefront')!,
  publicDoors.find(door => door.hingeSide === 'right')!,
])('$id — на торцах, обрамлении и ручках одна видимая поверхность при повороте', door => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const sync = buildDoors(scene, [door]);
    door.isOpen = true;
    for (const seconds of [0, 0.21, 0.21]) {
      updateDoor(door, { ...door.hinge, y: door.hinge.y + 5 }, seconds);
      sync();
      for (const mesh of scene.meshes) mesh.computeWorldMatrix(true);
      const { width, height, depth, yaw } = door.collider;
      const at = localBox(door.collider);
      for (const side of [-1, 1]) {
        const lateral = new Vector3(-side * Math.cos(yaw), 0, side * Math.sin(yaw));
        const fromSide = at(side * (width / 2 + 0.5), height * 0.38, 0.007, 0, 0, 0);
        const fromEnd = at(0.17, side < 0 ? -0.5 : height + 0.5, 0.022, 0, 0, 0);
        expect(checkFace(scene, fromSide, lateral)).toBeCloseTo(0.5, 4);
        expect(checkFace(scene, fromEnd, new Vector3(0, -side, 0))).toBeCloseTo(0.5, 4);

        const normal = new Vector3(-side * Math.sin(yaw), 0, -side * Math.cos(yaw));
        const latch = door.finish ? (width / 2 - 0.21) * (door.hingeSide === 'left' ? 1 : -1) : width * 0.381;
        for (const [x, y] of [[latch, height * 0.504], [0.13, height * 0.23], [0.13, height * 0.68]]) {
          checkFace(scene, at(x, y, side * (depth / 2 + 0.5), 0, 0, 0), normal);
        }
      }
    }
  } finally {
    engine.dispose();
  }
});

test('на обоих бамперах каждой машины накладка отделена от краски и номера', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const cars = createVehicles();
    buildVehicles(scene, cars)();
    for (const mesh of scene.meshes) mesh.computeWorldMatrix(true);
    for (const car of cars) {
      const { wheelRadius, cabin, depth, width } = car.model;
      const y = Math.min(wheelRadius * 2 + 0.025, cabin.beltHeight - 0.12) - 0.14;
      for (const end of [-1, 1]) {
        const dir = new Vector3(-end * Math.sin(car.yaw), 0, -end * Math.cos(car.yaw));
        for (const x of [-0.31, -0.14, 0.02, 0.17, 0.28]) {
          checkFace(scene, localBox(car)(x * width, y, end * (depth / 2 + 0.5), 0, 0, 0), dir);
        }
      }
    }
  } finally {
    engine.dispose();
  }
});

test('у торцов лестниц и под дверными перемычками видна одна поверхность', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    // Наружные перемычки мотеля входят в фасад, внутренние — в отделку.
    buildBlocks(scene);
    buildPublicRooms(scene);
    for (const { building, parts, rooms } of publicInteriors) {
      const step = parts.filter(part => part.kind === 'step').at(-1)?.bounds;
      if (step && building.id !== 'airport-tower') {
        // У открытого марша видна передняя кромка верхней ступени, сзади примыкает галерея.
        const open = building.id === motelId;
        const direction = open ? 1 : -1;
        const from = localBox(step)(0.17, open ? step.height - 0.08 : 1.12,
          -direction * (step.depth / 2 + 0.6), 0, 0, 0);
        checkFace(scene, from, new Vector3(direction * Math.sin(step.yaw), 0, direction * Math.cos(step.yaw)));
      }
      for (const { doorway } of rooms) {
        if (doorway) checkFace(scene, localBox(doorway)(0.23, -0.8, 0.01, 0, 0, 0), Vector3.Up());
      }
    }
  } finally {
    engine.dispose();
  }
});

test('крыши, вывески, указатели и борта самолёта не делят видимую грань с каркасом', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    buildBlocks(scene);
    buildJunctions(scene);
    function facade(id: string, x: number, y: number, z: number, down = false) {
      const building = blockBuildings.find(b => b.id === id)!;
      const from = localBox(building)(x, y, z - building.depth / 2, 0, 0, 0);
      const sign = z < 0 ? 1 : -1;
      checkFace(scene, from, down ? Vector3.Down()
        : new Vector3(sign * Math.sin(building.yaw), 0, sign * Math.cos(building.yaw)));
    }
    facade('town-daycare', 1.32, 5, -0.08, true);
    facade('airport-tower', 2.21, 3.44, -1);
    facade('town-jetts', 0.22, 6.17, 1);
    facade('town-plaza', 0.75, 9.03, 1);
    for (const sign of signs) checkFace(scene, localBox(sign)(0.02, 1, 0.01, 0, 0, 0), Vector3.Down());
    for (const side of [-1, 1]) {
      for (const y of [2.03, 3.65]) {
        checkFace(scene, planeBox(side * (cabinSides.x + 0.7), y, -4.8, 0, 0, 0), new Vector3(side, 0, 0));
      }
    }
  } finally {
    engine.dispose();
  }
});
