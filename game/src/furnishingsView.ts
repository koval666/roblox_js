import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { buildCabinets } from './cabinetView';
import type { CarryItem } from './carry';
import { buildCarry } from './carryView';
import type { HomeFurnishings } from './furnishings';
import type { Pose } from './map';
import { buildRestPlaces } from './restView';
import { localBox } from './structures';

export function buildFurnishings(scene: Scene, homes: readonly HomeFurnishings[]) {
  if (!homes.length) return () => {};
  buildRestPlaces(scene, homes.flatMap(home => home.places));
  const syncCabinets = buildCabinets(scene, homes.flatMap(home => home.cabinets));
  const palette = new Map<string, StandardMaterial>();
  const tables = new Map<CarryItem, (held: CarryItem | undefined) => void>();
  let previousHeld: CarryItem | undefined;

  function paint(color: string) {
    let material = palette.get(color);
    if (!material) {
      material = new StandardMaterial(`interior-${color}`, scene);
      material.diffuseColor = Color3.FromHexString(color);
      material.specularColor = Color3.Black();
      palette.set(color, material);
    }
    return material;
  }

  const rooms = homes.map(({ house, cabinets, places, tables: carrySets, props }) => {
    const root = new TransformNode(`${house.id}-interior`, scene);
    const staticModels = places.map(place => scene.getTransformNodeByName(place.id)!);
    const storage = cabinets.map(cabinet => scene.getTransformNodeByName(cabinet.id)!);
    for (const node of [...staticModels, ...storage]) node.parent = root;
    for (const set of carrySets) {
      const firstNode = scene.transformNodes.length;
      const sync = buildCarry(scene, set);
      const nodes = scene.transformNodes.slice(firstNode);
      const items = new Map(set.items.map(item => [item, nodes.find(node => node.name === item.id)!]));
      const moving = new Set(items.values());
      for (const node of nodes) {
        node.parent = root;
        if (!moving.has(node)) staticModels.push(node);
      }
      function syncTable(held: CarryItem | undefined) {
        sync(held);
        for (const [item, node] of items) {
          if (item !== held) node.parent = root;
        }
      }
      for (const item of set.items) tables.set(item, syncTable);
    }

    const batches = new Map<string, Mesh[]>();
    function batch(mesh: Mesh) {
      const material = mesh.material as StandardMaterial;
      const color = material.diffuseColor.toHexString();
      const meshes = batches.get(color) ?? [];
      meshes.push(mesh);
      batches.set(color, meshes);
    }

    // Статические детали объединяем по цвету внутри одного дома.
    for (const node of [...staticModels, ...storage]) {
      for (const mesh of node.getChildMeshes(true)) {
        if (mesh instanceof Mesh) batch(mesh);
      }
    }

    for (const { kind, bounds } of props) {
      const box = localBox(bounds);
      const { width: w, height: h, depth: d } = bounds;
      function piece(color: string, x: number, y: number, z: number, width: number, height: number, depth: number) {
        const pose = box(x, y, z, width, height, depth);
        const mesh = CreateBox(`${house.id}-${kind}`, pose, scene);
        mesh.rotation.y = pose.yaw;
        mesh.position.set(pose.x, pose.y + height / 2, pose.z);
        mesh.parent = root;
        mesh.material = paint(color);
        mesh.isPickable = false;
        batch(mesh);
      }

      const oak = '#94634C';
      const pale = '#DDD9CF';
      switch (kind) {
        case 'runner':
          piece('#B66E52', 0, 0, 0, w, h * 0.7, d);
          for (const side of [-1, 1]) {
            piece('#D8A879', side * (w / 2 - 0.08), h * 0.7, 0, 0.05, h * 0.3, d - 0.11);
          }
          break;
        case 'sink':
          piece(oak, 0, 0, 0, w - 0.09, 0.78, d - 0.06);
          piece(pale, 0, 0.78, 0, w, 0.08, d);
          piece('#536674', 0.18, 0.861, -0.07, 0.53, 0.012, 0.29);
          piece('#B8C5CA', 0.18, 0.861, 0.14, 0.06, 0.17, 0.06);
          piece('#B8C5CA', 0.18, 1.01, 0.08, 0.06, 0.05, 0.14);
          piece('#D6BC84', -0.28, 0.55, -d / 2 + 0.01, 0.19, 0.028, 0.035);
          break;
        case 'television':
          piece(oak, 0, 0, 0, w, 0.45, d);
          piece('#79523E', 0, 0.45, 0, w, 0.045, d);
          piece('#202731', 0, 0.495, 0, 0.42, 0.04, 0.28);
          piece('#202731', 0, 0.535, 0, 0.09, 0.13, 0.07);
          piece('#202731', 0, 0.66, 0.025, w - 0.12, h - 0.66, 0.07);
          piece('#354453', 0, 0.685, -0.013, w - 0.18, h - 0.71, 0.009);
          break;
        case 'nightstand':
          piece(oak, 0, 0, 0, w, h, d);
          piece('#79523E', 0, 0.35, -d / 2, w - 0.06, 0.22, 0.03);
          piece('#D6BC84', 0, 0.46, -d / 2 - 0.016, 0.13, 0.03, 0.023);
          break;
        case 'parking-stripe':
          piece('#DFB557', 0, 0, 0, w, h, d);
          break;
        case 'toolboard':
          piece('#79523E', 0, 0, 0, w, h, d);
          for (const [x, height] of [[-0.51, 0.25], [-0.08, 0.33], [0.44, 0.21]]) {
            piece('#B8C5CA', x, 0.095, -d / 2, 0.065, height, 0.038);
            piece('#DFB557', x, 0.075, -d / 2 - 0.015, 0.095, 0.085, 0.055);
          }
          piece('#B8C5CA', -0.08, 0.415, -d / 2, 0.19, 0.06, 0.038);
          break;
      }
    }

    for (const [color, meshes] of batches) {
      const mesh = meshes.length === 1 ? meshes[0] : Mesh.MergeMeshes(meshes, true, true);
      if (!mesh) continue;
      mesh.name = `${house.id}-furniture-${color}`;
      mesh.setParent(root);
      mesh.material = paint(color);
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
    }
    root.setEnabled(false);
    return { house, root, sin: Math.sin(house.yaw), cos: Math.cos(house.yaw) };
  });

  return (player: Pose, held: CarryItem | undefined) => {
    if (held !== previousHeld) {
      const oldTable = previousHeld && tables.get(previousHeld);
      const newTable = held && tables.get(held);
      oldTable?.(held);
      if (newTable !== oldTable) newTable?.(held);
      previousHeld = held;
    }
    syncCabinets();
    for (const { house, root, sin, cos } of rooms) {
      const dx = player.x - house.x;
      const dz = player.z - house.z;
      const right = dx * cos - dz * sin;
      const front = dx * sin + dz * cos;
      const annex = house.layout === 'garage' ? 5.6 : 0;
      const margin = 7;
      root.setEnabled(right >= -house.width / 2 - margin && right <= house.width / 2 + annex + margin
        && Math.abs(front) <= house.depth / 2 + margin);
    }
  };
}
