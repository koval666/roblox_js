import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { CreatePolyhedron } from '@babylonjs/core/Meshes/Builders/polyhedronBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { GameMap, House, MapObject } from './map';
import { garageParts, homePartitions } from './homes';
import { homeTerrace, houseCeiling, houseFloor, houseLevels, houseWalls, roofProfile, slopeRun, type WallBox } from './structures';

type Road = Extract<MapObject, { type: 'road' }>;
type Sidewalk = Extract<MapObject, { type: 'sidewalk' }>;

function streetGeometry(scene: Scene) {
  const box = CreateBox('unit-box', { size: 1 }, scene);
  const trunk = CreateCylinder('unit-trunk', {
    diameterTop: 0.62, diameterBottom: 1, height: 1, tessellation: 6,
  }, scene);
  const leaves = CreateIcoSphere('unit-leaves', { subdivisions: 1, radius: 0.5 }, scene);
  const templates = { box, trunk, leaves };
  for (const mesh of Object.values(templates)) mesh.setEnabled(false);
  const materials = new Map<string, StandardMaterial>();
  const batches = new Map<string, Mesh[]>();

  function material(color: string) {
    let result = materials.get(color);
    if (!result) {
      result = new StandardMaterial(`street-${color}`, scene);
      result.diffuseColor = Color3.FromHexString(color);
      result.specularColor = Color3.Black();
      materials.set(color, result);
    }
    return result;
  }

  function solid(name: string, pose: WallBox, color: string, pickable = false) {
    const mesh = box.clone(name);
    mesh.setEnabled(true);
    mesh.position.set(pose.x, pose.y + pose.height / 2, pose.z);
    mesh.scaling.set(pose.width, pose.height, pose.depth);
    mesh.rotation.y = pose.yaw;
    mesh.material = material(color);
    mesh.isPickable = pickable;
    return mesh;
  }

  function node(name: string, pose: Pick<WallBox, 'x' | 'y' | 'z' | 'yaw'>, parent?: TransformNode) {
    const result = new TransformNode(name, scene);
    if (parent) result.parent = parent;
    result.position.set(pose.x, pose.y, pose.z);
    result.rotation.y = pose.yaw;
    return result;
  }

  function detail(parent?: TransformNode) {
    return (
      color: string, x: number, y: number, z: number, width: number, height: number, depth: number,
      kind: keyof typeof templates = 'box',
    ) => {
      const mesh = templates[kind].clone('street-detail', parent ?? null);
      mesh.setEnabled(true);
      mesh.position.set(x, y, z);
      mesh.scaling.set(width, height, depth);
      mesh.material = material(color);
      mesh.isPickable = false;
      let batch = batches.get(color);
      if (!batch) {
        batch = [];
        batches.set(color, batch);
      }
      batch.push(mesh);
      return mesh;
    };
  }

  function finish() {
    // Мелкие неподвижные детали одного материала рисуются одним вызовом.
    for (const [color, batch] of batches) {
      const mesh = batch.length === 1 ? batch[0] : Mesh.MergeMeshes(batch, true, true)!;
      mesh.name = `street-details-${color}`;
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
    }
    for (const mesh of Object.values(templates)) mesh.dispose();
  }

  return { scene, material, solid, node, detail, finish };
}

type StreetGeometry = ReturnType<typeof streetGeometry>;
type AddDetail = ReturnType<StreetGeometry['detail']>;

const trim = '#FFF0D4';
const glass = '#3D697E';
const glint = '#639BB0';

function buildRoof(draw: StreetGeometry, house: House, root: TransformNode, hip: boolean) {
  const { id, height, color } = house;
  const add = draw.detail(root);
  const ceiling = houseCeiling(house);
  const halfWidth = ceiling.width / 2;
  const halfDepth = ceiling.depth / 2;
  const { fascia, rise } = roofProfile(house);
  const base = height + fascia;
  const roofColor = hip ? '#35536A' : '#81494D';
  add(trim, 0, height + fascia / 2, 0, halfWidth * 2, fascia, halfDepth * 2);

  const vertex = [
    [-halfWidth, 0, -halfDepth], [halfWidth, 0, -halfDepth],
    [halfWidth, 0, halfDepth], [-halfWidth, 0, halfDepth],
  ];
  let face: number[][];
  if (hip) {
    const ridge = halfWidth * 0.53;
    vertex.push([-ridge, rise, 0], [ridge, rise, 0]);
    face = [[0, 1, 2, 3], [1, 0, 4, 5], [2, 1, 5], [3, 2, 5, 4], [0, 3, 4]];
  } else {
    vertex.push([0, rise, -halfDepth], [0, rise, halfDepth]);
    face = [[0, 1, 2, 3], [1, 0, 4], [2, 1, 4, 5], [3, 2, 5], [0, 3, 5, 4]];
  }
  const roof = CreatePolyhedron(`${id}-roof`, { custom: { vertex, face } }, draw.scene);
  roof.parent = root;
  roof.position.y = base;
  roof.material = draw.material(hip ? roofColor : color);
  roof.isPickable = false;
  roof.freezeWorldMatrix();

  if (hip) {
    // Небольшая труба выступает над задним скатом.
    add('#EAE6DE', halfWidth * 0.3, base + rise * 0.85, halfDepth * 0.43, 0.45, rise, 0.4);
    add(roofColor, halfWidth * 0.3, base + rise * 1.35, halfDepth * 0.43, 0.57, 0.13, 0.52);
  } else {
    const slope = Math.atan2(rise, halfWidth);
    const length = Math.hypot(rise, halfWidth);
    for (const side of [-1, 1]) {
      const panel = add(roofColor, side * halfWidth / 2, base + rise / 2 + 0.07, 0,
        length + 0.11, 0.13, halfDepth * 2 + 0.15);
      panel.rotation.z = -side * slope;
    }
  }
}

function buildWindow(add: AddDetail, width: number, height: number, hip: boolean) {
  const frame = Math.min(0.1, width * 0.1, height * 0.1);
  add(trim, 0, 0, -0.06, width, height, 0.12);
  add(glass, 0, 0, -0.126, width - frame * 2, height - frame * 2, 0.023);
  add(trim, 0, 0, -0.146, frame * 0.65, height - frame * 2, 0.02);
  add(trim, 0, 0, -0.146, width - frame * 2, frame * 0.65, 0.02);
  add(glint, width * 0.23, height * 0.29, -0.143, width * 0.28, height * 0.09, 0.011);
  add(trim, 0, -height / 2, -0.105, width + frame * 2, frame * 1.35, 0.24);
  if (!hip) {
    const shutter = '#C66C5B';
    for (const side of [-1, 1]) {
      add(shutter, side * width * 0.62, 0, -0.052, width * 0.18, height * 0.86, 0.105);
    }
  }
}

function buildLevels(draw: StreetGeometry, house: House) {
  const add = draw.detail();
  const { slabs, steps, rails } = houseLevels(house);
  function part(box: WallBox, color: string) {
    const { x, y, z, width, height, depth, yaw } = box;
    add(color, x, y + height / 2, z, width, height, depth).rotation.y = yaw;
  }
  for (const slab of slabs) part(slab, '#E6DBBD');
  for (const [index, step] of steps.entries()) part(step, index % 2 ? '#C68958' : '#DFA771');
  for (const rail of rails) part(rail, '#386475');
}

function buildTerrace(add: AddDetail, house: House) {
  const terrace = homeTerrace({ ...house, x: 0, y: 0, z: 0, yaw: 0 });
  if (!terrace) return;
  const { opening, floor, rails } = terrace;
  const floorWidth = floor.width - house.wallThickness;
  const floorX = opening.x - floorWidth / 2;
  const grout = '#D5C9B5';
  const metal = '#3A3936';
  add(grout, floorX, floor.y + (floor.height - 0.012) / 2, floor.z, floorWidth, floor.height - 0.012, floor.depth);
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 5; row++) {
      const width = floorWidth / 3;
      const depth = floor.depth / 5;
      add((col + row) % 2 ? '#EFE6D7' : '#E8E0D2',
        floorX + (col - 1) * width, opening.y - 0.006, floor.z + (row - 2) * depth,
        width - 0.016, 0.012, depth - 0.016);
    }
  }

  for (const rail of rails) {
    const { x, y, z, width, height, depth } = rail;
    const alongZ = depth > width;
    const span = alongZ ? depth : width;
    const base = 0.61;
    add('#E7D3B9', x, y + base / 2, z, width, base, depth);
    add('#F3E4CD', x, y + base + 0.025, z, width, 0.05, depth);
    add(metal, x - (alongZ ? 0 : 0.035), y + height - 0.035, z, alongZ ? 0.13 : width + 0.07, 0.07,
      alongZ ? depth : 0.13);
    const posts = Math.ceil(span / 1.15);
    for (let i = 0; i < posts; i++) {
      const offset = ((i + 0.5) / posts - 0.5) * span;
      add(metal, x + (alongZ ? 0 : offset), y + (base + height) / 2, z + (alongZ ? offset : 0),
        0.09, height - base, 0.09);
    }
  }

  const { x, y, z, width, height } = opening;
  const frame = 0.085;
  add('#E3D6C3', x + house.wallThickness / 2 - 0.008, y + 0.005, z,
    house.wallThickness + 0.016, 0.01, width);
  for (const side of [-1, 1]) {
    add(metal, x - 0.025, y + height / 2, z + side * (width + frame) / 2, 0.1, height, frame);
    const lightZ = z + side * (width / 2 + 0.34);
    add(metal, x - 0.06, y + 1.9, lightZ, 0.12, 0.44, 0.2);
    add('#FFD599', x - 0.128, y + 1.9, lightZ, 0.024, 0.32, 0.14);
  }
  add(metal, x - 0.025, y + height + frame / 2, z, 0.1, frame, width + 2 * frame);
}

function buildHouse(draw: StreetGeometry, house: House, sidewalks: Sidewalk[]) {
  const { id, width, height, depth, doorWidth, doorHeight, color } = house;
  const hip = house.roof === 'hip';
  const root = draw.node(id, house);
  const add = draw.detail(root);
  for (const wall of [...homePartitions(house), ...garageParts(house)]) {
    const color = wall.surface ? '#B3B7B5' : wall.height < 0.2 ? '#475868' : '#F5E2C9';
    draw.detail()(color, wall.x, wall.y + wall.height / 2, wall.z,
      wall.width, wall.height, wall.depth).rotation.y = wall.yaw;
  }
  for (const [index, wall] of houseWalls(house).entries()) {
    const mesh = draw.solid(`${id}-wall-${index}`, wall, color, true);
    mesh.freezeWorldMatrix();
  }
  const floor = houseFloor(house);
  add(hip ? '#CDE1DE' : '#DFC5AC', 0, floor.y - house.y + floor.height / 2, 0, width, floor.height, depth);
  if (house.floors === 2) {
    buildLevels(draw, house);
    for (const side of [-1, 1]) {
      add(trim, 0, height / 2 - 0.08, side * depth / 2, width + 0.12, 0.16, 0.12);
      const sill = house.layout === 'double' && side === -1 ? 0.18 : 0.08;
      add(trim, side * width / 2, height / 2 - sill, 0, 0.12, 0.16, depth);
    }
    buildTerrace(add, house);
  }
  buildRoof(draw, house, root, hip);

  const jambWidth = (width - doorWidth) / 2;
  const casing = Math.min(0.16, jambWidth * 0.15, doorWidth * 0.1, (height - doorHeight) * 0.4);
  const front = -depth / 2;
  const doorEdge = doorWidth / 2 + casing / 2;
  add(trim, -doorEdge, doorHeight / 2, front - 0.04, casing, doorHeight, 0.09);
  add(trim, doorEdge, doorHeight / 2, front - 0.04, casing, doorHeight, 0.09);
  add(trim, 0, doorHeight + casing / 2, front - 0.04, doorWidth + casing * 2, casing, 0.09);

  const floors = house.floors ?? 1;
  const floorHeight = height / floors;
  const windowHeight = Math.min(1.32, floorHeight * 0.41);
  const frontWindow = Math.min(hip ? 2.05 : 1.6, jambWidth * 0.62);
  for (let level = 0; level < floors; level++) {
    const windowY = floorHeight * (level + 0.56);
    for (const side of [-1, 1]) {
      const frontX = side * (doorWidth / 2 + jambWidth / 2);
      const facade = draw.node('front-window', { x: frontX, y: windowY, z: front, yaw: 0 }, root);
      buildWindow(draw.detail(facade), frontWindow, windowHeight, hip);
      if (side === 1 && house.layout === 'garage') continue;
      const lateral = draw.node('side-window', {
        x: side * width / 2, y: windowY,
        z: house.layout === 'double' && level === 1 && side === -1 ? depth * 0.29 : 0,
        yaw: -side * Math.PI / 2,
      }, root);
      buildWindow(draw.detail(lateral), Math.min(1.72, depth * 0.33), windowHeight, hip);
    }
    const rear = draw.node('rear-window', { x: 0, y: windowY, z: depth / 2, yaw: Math.PI }, root);
    buildWindow(draw.detail(rear), Math.min(1.8, width * 0.34), windowHeight, hip);
  }

  const pathWidth = doorWidth + casing * 2;
  const path = house.layout ? 6.05 - depth / 2 : approachLength(house, pathWidth, sidewalks);
  if (house.layout === 'garage') {
    // Площадка перед открытым гаражом соединяется с подъездом по оси фасада.
    add('#B3B7B5', 3.45, -0.017, -7.1, 10.5, 0.08, 4.2);
  }
  add('#D4C8B4', 0, -0.012, front - path / 2, pathWidth, 0.08, path);
  add(hip ? '#448385' : '#A15C48', 0, 0.033, front - Math.min(0.4, path / 2),
    doorWidth * 0.84, 0.015, Math.min(0.52, path * 0.8));
  for (const side of [-1, 1]) {
    const x = side * (doorWidth / 2 + jambWidth * 0.34);
    const planter = Math.min(0.48, jambWidth * 0.33, depth * 0.14);
    const pot = add(hip ? '#486775' : '#B7654C', x, planter * 0.34, front - planter * 0.55,
      planter, planter * 0.68, planter, 'trunk');
    pot.rotation.x = Math.PI;
    add(hip ? '#459A73' : '#679E47', x, planter * 0.91, front - planter * 0.55,
      planter * 0.94, planter * 0.8, planter * 0.94, 'leaves');
    add(hip ? '#F3BD7E' : '#FFE39B', x + planter * 0.15, planter * 1.23, front - planter * 0.62,
      planter * 0.27, planter * 0.24, planter * 0.27, 'leaves');
    const lightY = doorHeight * 0.84;
    add('#43545D', side * (doorEdge + casing * 1.6), lightY, front - 0.04,
      casing, casing * 1.5, 0.1);
    add('#FFDC99', side * (doorEdge + casing * 1.6), lightY - casing * 0.1, front - 0.102,
      casing * 0.65, casing * 0.8, 0.037);
  }
}

function approachLength(house: House, pathWidth: number, sidewalks: Sidewalk[]) {
  const dx = -Math.sin(house.yaw);
  const dz = -Math.cos(house.yaw);
  const x = house.x + dx * house.depth / 2;
  const z = house.z + dz * house.depth / 2;
  let nearest = Infinity;
  for (const sidewalk of sidewalks) {
    const sin = Math.sin(sidewalk.yaw);
    const cos = Math.cos(sidewalk.yaw);
    const u = (x - sidewalk.x) * cos - (z - sidewalk.z) * sin;
    const v = (x - sidewalk.x) * sin + (z - sidewalk.z) * cos;
    const forwardU = dx * cos - dz * sin;
    const forwardV = dx * sin + dz * cos;
    if (Math.abs(forwardV) < 0.2) continue;
    // Первая кромка тротуара по направлению от двери.
    const edge = -Math.sign(forwardV) * sidewalk.depth / 2;
    const distance = (edge - v) / forwardV;
    if (distance > 0 && Math.abs(u + forwardU * distance) < sidewalk.width / 2) {
      const cornerOffset = Math.abs(forwardU / forwardV) * pathWidth / 2;
      nearest = Math.min(nearest, distance + cornerOffset + 0.04);
    }
  }
  return nearest === Infinity ? 1.45 : nearest;
}

function buildRoad(draw: StreetGeometry, road: Road) {
  draw.solid(road.id, road, road.color).freezeWorldMatrix();
  const add = draw.detail(draw.node(`${road.id}-details`, road));
  const edge = road.depth * 0.435;
  const paintY = road.height + 0.004;
  for (const side of [-1, 1]) {
    add('#F0E8CF', 0, paintY, side * edge, road.width * 0.99, 0.005, road.depth * 0.018);
  }
  const dashCount = Math.max(1, Math.min(80, Math.floor(road.width / 4)));
  const spacing = road.width / dashCount;
  for (let i = 0; i < dashCount; i++) {
    const x = (i + 0.5) * spacing - road.width / 2;
    add('#FFDC88', x, paintY, 0, spacing * 0.52, 0.005, road.depth * 0.024);
  }
}

function buildSidewalk(draw: StreetGeometry, sidewalk: Sidewalk, road: Road) {
  draw.solid(sidewalk.id, sidewalk, sidewalk.color).freezeWorldMatrix();
  const add = draw.detail(draw.node(`${sidewalk.id}-details`, sidewalk));
  const count = Math.max(1, Math.min(100, Math.round(sidewalk.width / 2.4)));
  const length = sidewalk.width / count;
  for (let i = 1; i < count; i++) {
    add('#C0B6A6', i * length - sidewalk.width / 2, sidewalk.height + 0.003, 0,
      Math.min(0.035, length * 0.04), 0.004, sidewalk.depth * 0.92);
  }
  const away = Math.sign((sidewalk.x - road.x) * Math.sin(sidewalk.yaw)
    + (sidewalk.z - road.z) * Math.cos(sidewalk.yaw)) || 1;
  const verge = away * (sidewalk.depth / 2 + 1.1);
  for (const side of [-1, 1]) {
    // У южного тротуара оставляем обзор припаркованных машин.
    const x = side * sidewalk.width * (away < 0 ? 0.42 : 0.27);
    const y = sidewalk.height - 0.025;
    const tall = side > 0 ? 1.15 : 1;
    add('#8B6451', x, y + tall * 0.88, verge, 0.34, tall * 1.76, 0.34, 'trunk');
    add('#44935A', x, y + tall * 2.02, verge, 2.22, tall * 2.33, 2.1, 'leaves');
    add('#6CB254', x - 0.48, y + tall * 1.83, verge - 0.12, 1.41, tall * 1.51, 1.54, 'leaves');
    add('#88BD5B', x + 0.25, y + tall * 2.56, verge - 0.25, 1.45, tall * 1.59, 1.48, 'leaves');
  }
}

function buildSlope(draw: StreetGeometry, slope: Extract<MapObject, { type: 'slope' }>) {
  function ring(inset: number, y: number) {
    const x = slope.width / 2 - inset;
    const z = slope.depth / 2 - inset;
    return [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]];
  }
  const vertex = [...ring(0, 0), ...ring(slopeRun(slope), slope.height)];
  const face = [[4, 7, 6, 5], [1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7], [0, 3, 7, 4]];
  const mesh = CreatePolyhedron(slope.id, { custom: { vertex, face } }, draw.scene);
  mesh.position.set(slope.x, slope.y, slope.z);
  mesh.rotation.y = slope.yaw;
  mesh.material = draw.material(slope.color);
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
}

export function buildStreet(scene: Scene, map: GameMap): void {
  const draw = streetGeometry(scene);
  const roads = new Map(map.objects.filter(object => object.type === 'road').map(road => [road.id, road]));
  const sidewalks = map.objects.filter(object => object.type === 'sidewalk');
  for (const road of roads.values()) buildRoad(draw, road);
  for (const sidewalk of sidewalks) buildSidewalk(draw, sidewalk, roads.get(sidewalk.roadId)!);
  for (const object of map.objects) {
    if (object.type === 'house') buildHouse(draw, object, sidewalks);
    if (object.type === 'slope') buildSlope(draw, object);
  }
  draw.finish();
}
