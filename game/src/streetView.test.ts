import { Ray } from '@babylonjs/core/Culling/ray';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { loadMap } from './map';
import { buildStreet } from './streetView';
import { houseWalls } from './structures';

test('ширина и поворот дома согласованно меняют проём, модель и границы стен', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const source = loadMap();
    const original = source.objects.find(object => object.type === 'house')!;
    const house = { ...original, width: 11, yaw: Math.PI / 2, y: 0.25 };
    const map = loadMap({ ...source, objects: [house] });
    buildStreet(scene, map);

    const walls = houseWalls(house);
    expect(walls[0].x).toBeCloseTo(house.x);
    expect(walls[0].z).toBeCloseTo(house.z + (house.width - house.wallThickness) / 2);
    expect(walls[2].width).toBe(house.width);
    const meshes = walls.map((wall, index) => {
      const mesh = scene.getMeshByName(`${house.id}-wall-${index}`)!;
      expect(mesh.position.asArray()).toEqual([wall.x, wall.y + wall.height / 2, wall.z]);
      expect(mesh.scaling.asArray()).toEqual([wall.width, wall.height, wall.depth]);
      expect(mesh.rotation.y).toBe(wall.yaw);
      return mesh;
    });

    function hitsFront(z: number, y: number) {
      const ray = new Ray(
        new Vector3(house.x - house.depth / 2 - 1, house.y + y, house.z + z),
        Vector3.Right(),
        2,
      );
      return meshes.some(mesh => ray.intersectsMesh(mesh).hit);
    }

    expect(hitsFront(0, house.doorHeight / 2)).toBe(false);
    expect(hitsFront(house.doorWidth / 2 + 0.1, house.doorHeight / 2)).toBe(true);
    expect(hitsFront(0, (house.doorHeight + house.height) / 2)).toBe(true);
  } finally {
    engine.dispose();
  }
});

test('улица строит покрытия по карте и разные крыши', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const map = loadMap();
    buildStreet(scene, map);
    for (const object of map.objects) {
      if (object.type === 'house') {
        const roof = scene.getMeshByName(`${object.id}-roof`)!;
        const bounds = roof.getBoundingInfo().boundingBox;
        expect(bounds.maximum.x - bounds.minimum.x).toBeGreaterThan(object.width);
        expect(bounds.maximum.y).toBeGreaterThan(1);
      } else if (object.type === 'slope') {
        const bounds = scene.getMeshByName(object.id)!.getBoundingInfo().boundingBox;
        expect(bounds.maximum.y).toBeCloseTo(object.height);
        expect(bounds.maximum.x - bounds.minimum.x).toBeCloseTo(object.width);
      } else {
        const mesh = scene.getMeshByName(object.id)!;
        expect(mesh.scaling.asArray()).toEqual([object.width, object.height, object.depth]);
      }
    }
    const peach = scene.getMeshByName('peach-roof')!;
    const mint = scene.getMeshByName('mint-roof')!;
    const peachBounds = peach.getBoundingInfo().boundingBox;
    const mintBounds = mint.getBoundingInfo().boundingBox;
    expect(peachBounds.maximum.y).toBeGreaterThan(mintBounds.maximum.y);
    const mintPositions = mint.getVerticesData('position')!;
    const mintRidgeZ: number[] = [];
    for (let i = 0; i < mintPositions.length; i += 3) {
      if (mintPositions[i + 1] === mintBounds.maximum.y) mintRidgeZ.push(mintPositions[i + 2]);
    }
    expect(mintRidgeZ.length).toBeGreaterThan(0);
    expect(mintRidgeZ.every(z => z === 0)).toBe(true);
    expect(scene.getMeshByName('street-details-#FFDC88')).toBeTruthy();
    expect(scene.getMeshByName('street-details-#44935A')).toBeTruthy();
  } finally {
    engine.dispose();
  }
});

test('в модели над серединой лестницы открыт проход, рядом с ним есть перекрытие', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const map = loadMap();
    const house = map.objects.find(object => object.type === 'house' && object.floors === 2)!;
    buildStreet(scene, map);
    function hit(x: number, y: number, length: number) {
      const start = new Vector3(house.x + x * Math.cos(house.yaw), y, house.z - x * Math.sin(house.yaw));
      const ray = new Ray(start, Vector3.Down(), length);
      return scene.meshes.some(mesh => ray.intersectsMesh(mesh).hit);
    }
    expect(hit(0, house.height / 2 + 0.5, 1)).toBe(true);
    expect(hit(3.2, house.height / 2 + 0.5, 1)).toBe(false);
    expect(hit(3.2, house.height / 2 + 0.5, 2.5)).toBe(true);
  } finally {
    engine.dispose();
  }
});
