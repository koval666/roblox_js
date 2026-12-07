import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { expect, test } from 'vitest';
import { buildCabinets } from './cabinetView';
import { cabinetDesign, createCabinets, toggleCabinet, updateCabinets } from './cabinets';
import { movePlayer, playerRadius } from './collision';
import { findInteraction, type InteractionTarget } from './interaction';
import { loadMap } from './map';
import { houseLevels, houseWalls } from './structures';

const mint = loadMap().objects.find(object => object.id === 'mint');
if (mint?.type !== 'house') throw new Error('В карте нужен дом mint');
const { yaw } = mint;
const sin = Math.sin(yaw);
const cos = Math.cos(yaw);
const ground = mint.y + 0.01;

function approach(target: Pick<InteractionTarget, 'x' | 'z'>, distance = 1.35) {
  return { x: target.x - distance * sin, z: target.z - distance * cos, y: ground, yaw };
}

test('у каждого шкафа с прохода отдельно выбираются створки и ящик', () => {
  const cabinets = createCabinets(mint);
  const targets = cabinets.flatMap(cabinet => cabinet.targets);
  const { slabs, steps, rails } = houseLevels(mint);
  const walls = [...houseWalls(mint), ...slabs, ...steps, ...rails, ...cabinets.map(cabinet => cabinet.collider)];
  expect(cabinets).toHaveLength(2);
  expect(new Set(targets.map(target => target.id)).size).toBe(4);

  for (const target of targets) {
    const player = approach(target);
    expect(findInteraction(player, targets, walls)).toBe(target);
    expect(findInteraction({ ...player, yaw: yaw + Math.PI }, targets, walls)).toBeUndefined();
    expect(findInteraction({ ...player, y: player.y + mint.height / 2 }, targets, walls)).toBeUndefined();
    const outside = approach(target, -1.4);
    expect(findInteraction({ ...outside, yaw: yaw + Math.PI }, targets, walls)).toBeUndefined();
  }

  for (const { targets: [cupboard, drawer] } of cabinets) {
    const center = { x: (cupboard.x + drawer.x) / 2, z: (cupboard.z + drawer.z) / 2 };
    const player = approach(center, 1.1);
    const turn = Math.PI * 0.3;
    expect(findInteraction({ ...player, yaw: yaw - turn }, targets, walls)).toBe(cupboard);
    expect(findInteraction({ ...player, yaw: yaw + turn }, targets, walls)).toBe(drawer);
  }
});

test('путь вдоль центра дома свободен, перед мебелью есть место для подвижных деталей', () => {
  const cabinets = createCabinets(mint);
  const walls = cabinets.map(cabinet => cabinet.collider);
  const across = movePlayer(mint, 2.5 * sin, 2.5 * cos, walls);
  expect(across.x).toBeCloseTo(mint.x + 2.5 * sin);
  expect(across.z).toBeCloseTo(mint.z + 2.5 * cos);

  for (const { targets: [cupboard], collider } of cabinets) {
    const player = approach(cupboard);
    const stopped = movePlayer(player, 1.3 * sin, 1.3 * cos, walls);
    const fromCenter = (collider.x - stopped.x) * sin + (collider.z - stopped.z) * cos;
    expect(fromCenter).toBeCloseTo(collider.depth / 2 + playerRadius);
  }
});

test('створки поворачиваются у петель, ящик выдвигается, соседние части и корпуса остаются на месте', () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const cabinets = createCabinets(mint);
    const [first, second] = cabinets;
    const [cupboard, drawer] = first.targets;
    const sync = buildCabinets(scene, cabinets);
    const root = scene.getTransformNodeByName(first.id)!;
    const firstPosition = root.position.clone();
    const firstCollider = { ...first.collider };
    const firstLeftHinge = scene.getTransformNodeByName(`${first.id}-hinge-1`)!;
    const firstRightHinge = scene.getTransformNodeByName(`${first.id}-hinge--1`)!;
    const firstDrawer = scene.getTransformNodeByName(drawer.id)!;
    const secondDrawer = scene.getTransformNodeByName(second.targets[1].id)!;
    const closedDrawer = firstDrawer.position.z;
    const hingePosition = firstLeftHinge.position.clone();

    expect(toggleCabinet(cupboard)).toBe(true);
    updateCabinets(cabinets, 0.2);
    sync();
    expect(cupboard.progress).toBe(0.5);
    expect(firstLeftHinge.rotation.y).toBeCloseTo(cabinetDesign.doorSwing / 2);
    expect(firstRightHinge.rotation.y).toBeCloseTo(-cabinetDesign.doorSwing / 2);
    expect(firstLeftHinge.position.equals(hingePosition)).toBe(true);
    expect(firstDrawer.position.z).toBe(closedDrawer);

    expect(toggleCabinet(drawer)).toBe(true);
    updateCabinets(cabinets, 1);
    sync();
    expect(firstDrawer.position.z).toBeCloseTo(closedDrawer - cabinetDesign.drawerTravel);
    expect(firstLeftHinge.rotation.y).toBeCloseTo(cabinetDesign.doorSwing);
    expect(root.position.equals(firstPosition)).toBe(true);
    expect(first.collider).toEqual(firstCollider);
    expect(second.targets.every(target => !target.isOpen && target.progress === 0)).toBe(true);
    expect(secondDrawer.position.z).toBe(closedDrawer);

    toggleCabinet(cupboard);
    toggleCabinet(drawer);
    updateCabinets(cabinets, 1);
    sync();
    expect(firstLeftHinge.rotation.y).toBe(0);
    expect(firstDrawer.position.z).toBe(closedDrawer);
  } finally {
    engine.dispose();
  }
});
