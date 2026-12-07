import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { blockBuildings, blockUpperRooms } from './blocks';
import { buildBlocks } from './blocksView';
import { publicFacade } from './facades';
import type { WallBox } from './structures';

function halfFootprint({ width, depth, yaw }: WallBox) {
  const cos = Math.abs(Math.cos(yaw));
  const sin = Math.abs(Math.sin(yaw));
  return { x: (width * cos + depth * sin) / 2, z: (width * sin + depth * cos) / 2 };
}

test.each(blockBuildings)('$id имеет вывеску, декор и свободный просвет у входов', building => {
  const { details, signs } = publicFacade(building);
  expect(signs.map(sign => sign.label)).toContain(building.label);
  expect(details.length).toBeGreaterThan(6);
  for (const part of details) {
    expect(part.height).toBeGreaterThan(0);
    expect(part.width).toBeGreaterThan(0);
    expect(part.depth).toBeGreaterThan(0);
  }
  const entrances = [...building.entrances, ...(building.rearEntrance ? [building.rearEntrance] : [])];
  for (const entry of entrances) {
    const { x, z, yaw } = entry.at;
    const overlapping = details.filter(part => {
      const offset = (part.x - x) * Math.cos(yaw) - (part.z - z) * Math.sin(yaw);
      const distance = (part.x - x) * Math.sin(yaw) + (part.z - z) * Math.cos(yaw);
      const bounds = halfFootprint({ ...part, yaw: part.yaw - yaw });
      return distance < bounds.z + 0.005 && part.y + part.height > 0.05 && part.y < entry.height - 0.005
        && Math.abs(offset) < bounds.x + entry.width / 2 - 0.005;
    });
    expect(overlapping, entry.id).toEqual([]);
  }
});

test('боковые окна и козырьки не заходят на соседние здания', () => {
  for (const building of blockBuildings) {
    const { details } = publicFacade(building);
    for (const neighbor of blockBuildings) {
      if (neighbor === building) continue;
      const size = halfFootprint(neighbor);
      const overlapping = details.some(part => {
        const bounds = halfFootprint(part);
        return Math.abs(part.x - neighbor.x) < bounds.x + size.x - 0.005
          && Math.abs(part.z - neighbor.z) < bounds.z + size.z - 0.005;
      });
      expect(overlapping, `${building.id} → ${neighbor.id}`).toBe(false);
    }
  }
});

test('верхние помещения различимы с улицы, детали объединены по материалам', () => {
  const labels = blockBuildings.flatMap(building => publicFacade(building).signs.map(sign => sign.label));
  for (const room of blockUpperRooms) expect(labels).toContain(room.label);

  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    buildBlocks(scene);
    const batches = scene.meshes.filter(mesh => mesh.name.endsWith('-details'));
    expect(batches.length).toBeGreaterThan(0);
    expect(batches.length).toBeLessThanOrEqual(26);
    expect(batches.every(mesh => !mesh.isPickable && mesh.isWorldMatrixFrozen)).toBe(true);
    for (const building of blockBuildings) expect(scene.getMeshByName(building.id)).not.toBeNull();
  } finally {
    engine.dispose();
  }
});
