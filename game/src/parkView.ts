import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinderVertexData } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateIcoSphereVertexData } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import {
  fountainRadius, fountainSides, parkBenches, parkBollards, parkBox, parkPlanters, parkPoolBounds,
  parkPoolSlide, parkPoolStairs, parkSlideChute, parkSlideDeck, parkSwing, parkSwingPosts, parkSwingSeats, parkTrees,
} from './park';
import { localBox, type WallBox } from './structures';

const stone = '#E8E8DC';
const trim = '#FCFAF0';
const metal = '#364649';
const blue = '#32A1C9';
const red = '#CC6152';
const grass = '#72A958';

export function geometry() {
  const parts: VertexData[] = [];
  function add(data: VertexData, hex: string) {
    const color = Color4.FromHexString(hex + 'FF').asArray();
    data.uvs = null;
    data.colors = Array.from({ length: data.positions!.length / 3 }, () => color).flat();
    parts.push(data);
  }

  function box(shape: WallBox, color: string) {
    const { x, y, z, width, height, depth, yaw } = shape;
    add(CreateBoxVertexData({ width, height, depth }).transform(
      Matrix.RotationY(yaw).setTranslationFromFloats(x, y + height / 2, z),
    ), color);
  }

  function tile(x: number, y: number, z: number, width: number, height: number, depth: number, color: string, yaw = 0) {
    box(parkBox(x, y, z, width, height, depth, yaw), color);
  }

  function cylinder(x: number, y: number, z: number, bottom: number, top: number, height: number, color: string, sides = 12) {
    add(CreateCylinderVertexData({ diameterBottom: bottom, diameterTop: top, height, tessellation: sides })
      .transform(Matrix.Translation(x, y + height / 2, z)), color);
  }

  function beam(from: Vector3, to: Vector3, bottom: number, top: number, color: string, sides = 6) {
    const direction = to.subtract(from);
    const length = direction.length();
    const rotation = Quaternion.FromUnitVectorsToRef(Vector3.Up(), direction.scale(1 / length), new Quaternion());
    add(CreateCylinderVertexData({ diameterBottom: bottom, diameterTop: top, height: length, tessellation: sides })
      .transform(Matrix.Compose(Vector3.One(), rotation, Vector3.Center(from, to))), color);
  }

  function crown(position: Vector3, size: Vector3, yaw: number, color: string) {
    add(CreateIcoSphereVertexData({ radius: 1, subdivisions: 1, flat: true }).transform(
      Matrix.Compose(size, Quaternion.RotationYawPitchRoll(yaw, 0.2, 0.16), position),
    ), color);
  }

  function finish(scene: Scene, name: string, glow = '#000000') {
    const mesh = new Mesh(name, scene);
    parts[0].merge(parts.slice(1)).applyToMesh(mesh);
    const material = new StandardMaterial(name, scene);
    material.specularColor = Color3.Black();
    material.emissiveColor = Color3.FromHexString(glow);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    return mesh;
  }

  return { add, box, tile, cylinder, beam, crown, finish };
}

type Geometry = ReturnType<typeof geometry>;

function surface(positions: number[], indices: number[]) {
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.normals = normals;
  return data;
}

function ring([height, outset]: [number, number]) {
  return Array.from({ length: fountainSides }, (_, i) => {
    const angle = i * Math.PI * 2 / fountainSides;
    const radius = fountainRadius(angle) + outset;
    return [radius * Math.sin(angle), height, radius * Math.cos(angle)];
  }).flat();
}

function fountainBand(draw: Geometry, lower: [number, number], upper: [number, number], color: string) {
  const positions = [...ring(lower), ...ring(upper)];
  const indices: number[] = [];
  for (let i = 0; i < fountainSides; i++) {
    const next = (i + 1) % fountainSides;
    indices.push(i, i + fountainSides, next + fountainSides, i, next + fountainSides, next);
  }
  draw.add(surface(positions, indices), color);
}

function fountain(draw: Geometry, water: Geometry, light: Geometry) {
  fountainBand(draw, [0.048, 0.18], [0.17, 0.18], '#CED5D4');
  fountainBand(draw, [0.17, 0.18], [0.23, 0.03], stone);
  fountainBand(draw, [0.23, 0.03], [0.54, 0.04], '#DDE4E2');
  fountainBand(draw, [0.54, 0.04], [0.64, 0.15], trim);
  fountainBand(draw, [0.64, 0.15], [0.68, 0.07], '#EAEFEA');
  fountainBand(draw, [0.68, 0.07], [0.68, -0.2], trim);
  fountainBand(draw, [0.68, -0.2], [0.48, -0.29], '#B8D8DA');

  const indices: number[] = [];
  for (let i = 0; i < fountainSides; i++) indices.push(fountainSides, (i + 1) % fountainSides, i);
  water.add(surface([...ring([0.49, -0.26]), 0, 0.49, 0], indices), '#54BBD6');
  draw.cylinder(0, 0.48, 0, 1.48, 1.32, 0.16, trim, 10);
  draw.cylinder(0, 0.64, 0, 1.12, 0.63, 0.91, stone, 10);
  draw.cylinder(0, 1.55, 0, 0.63, 0.83, 0.13, '#D0DAD9', 10);
  draw.cylinder(0, 1.68, 0, 0.83, 1.13, 0.12, trim, 10);
  draw.cylinder(0, 1.8, 0, 1.13, 0.83, 0.13, stone, 10);
  draw.cylinder(0, 1.93, 0, 0.38, 0.28, 0.15, '#8AA7A9', 10);
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2;
    const x = Math.sin(angle) * 3.52;
    const z = Math.cos(angle) * 3.52;
    draw.tile(x, 0.22, z, 0.45, 0.12, 0.075, metal, angle);
    light.tile(x * 1.012, 0.25, z * 1.012, 0.33, 0.05, 0.032, '#FCF6D5', angle);
  }
}

function buildJets(scene: Scene) {
  const streams = geometry();
  const origin = new Vector3(0, 2.05, 0);
  const arcs = Array.from({ length: 9 }, (_, i) => {
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    const reach = i % 2 ? 2.37 : 1.57;
    const peak = i % 2 ? 2.22 : 2.8;
    const arc = (t: number) => new Vector3(Math.sin(angle) * reach * t,
      origin.y + peak * 4 * t * (1 - t) - 1.54 * t * t, Math.cos(angle) * reach * t);
    let from = arc(0);
    for (let j = 1; j <= 13; j++) {
      const to = arc(j / 13);
      streams.beam(from, to, 0.069 - j * 0.003, 0.066 - j * 0.003, '#9BE2ED');
      from = to;
    }
    return arc;
  });
  streams.cylinder(0, origin.y, 0, 0.19, 0.037, 2.86, '#C3F4F6', 8);
  streams.finish(scene, 'town-fountain-jets', '#30535D');

  // Все движущиеся капли записываются в один буфер вершин.
  const drops = new Mesh('town-fountain-spray', scene);
  const positions = new Float32Array(arcs.length * 12 * 3);
  const indices = arcs.flatMap((_, i) => Array.from({ length: 12 }, (_, j) => i * 12 + j));
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.applyToMesh(drops, true);
  const material = new StandardMaterial('town-fountain-spray', scene);
  material.disableLighting = true;
  material.emissiveColor = Color3.FromHexString('#B9F5FF');
  material.pointsCloud = true;
  material.pointSize = 2.5;
  drops.material = material;
  drops.isPickable = false;
  drops.alwaysSelectAsActiveMesh = true;

  let time = 0;
  scene.onBeforeRenderObservable.add(() => {
    time += Math.min(scene.getEngine().getDeltaTime(), 60) / 1000;
    for (const [i, arc] of arcs.entries()) {
      for (let j = 0; j < 12; j++) {
        const t = (time * (0.4 + i * 0.013) + j / 12 + i * 0.093) % 1;
        const point = arc(t);
        const offset = (i * 12 + j) * 3;
        positions[offset] = point.x + Math.sin(j * 13) * t * 0.28;
        positions[offset + 1] = point.y;
        positions[offset + 2] = point.z + Math.cos(j * 21) * t * 0.28;
      }
    }
    drops.updateVerticesData('position', positions);
  });
}

function paving(draw: Geometry) {
  draw.tile(-3, 0, 6, 42, 0.024, 26, grass);
  draw.tile(5.2, 0.018, 0.5, 25.6, 0.023, 15, '#B9B9A7');
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 13; column++) {
      const x = -6.55 + column * 1.962;
      const z = -6.06 + row * 1.875;
      const colors = ['#D4D5C6', '#DEDED0', '#CFD0C2', '#D6D8CB'];
      draw.tile(x, 0.038, z, 1.933, 0.014, 1.846, colors[(row * 3 + column * 7) % colors.length]);
    }
  }
  draw.tile(5.2, 0.049, 0, 25.6, 0.01, 2.45, '#F4EFE0');
  draw.tile(0, 0.049, -3.5, 2.5, 0.011, 7, '#F4EFE0');
  draw.tile(0, 0.049, 5.25, 2.5, 0.011, 5.5, '#F4EFE0');
  for (const [x, z, width, depth] of [[-5.05, -3.4, 4.1, 2.58], [6.8, -3.4, 9.7, 2.58],
    [-4.5, 5.46, 4.12, 2.08], [6.72, 3.25, 9.4, 1.95], [12.8, 5.6, 3.4, 2.02]]) {
    draw.tile(x, 0.049, z, width, 0.045, depth, '#A4AE8B');
    draw.tile(x, 0.091, z, width - 0.2, 0.012, depth - 0.2, '#89AF63');
  }
  draw.tile(-2.25, 0.025, 13.7, 3.2, 0.018, 10.6, '#E5DFC6');
  draw.tile(-11.1, 0.025, 13.55, 12.5, 0.018, 2.55, '#E5DFC6');
  draw.tile(8.1, 0.025, 10.15, 19.8, 0.017, 2.15, '#E5DFC6');
  draw.tile(-16.75, 0.025, -4.65, 13.45, 0.018, 1.6, '#E5DFC6');
  draw.tile(-9.45, 0.027, 3.2, 2.47, 0.022, 15.8, '#E5DFC6');
}

function garden(draw: Geometry, light: Geometry) {
  for (const { trunk, turn, shade } of parkTrees) {
    const { x, z, width, height } = trunk;
    draw.tile(x, 0.026, z, 2.6, 0.1, 2.5, '#A9AF91');
    draw.tile(x, 0.122, z, 2.37, 0.017, 2.27, '#8B7056');
    draw.cylinder(x, 0.132, z, width, width * 0.58, height, '#805D43', 7);
    const tones = shade ? ['#5D9560', '#76AC69', '#A4C47E'] : ['#47794F', '#629858', '#89B961'];
    for (let i = 0; i < 5; i++) {
      const angle = turn + i * 2.4;
      const radius = i === 4 ? 0.4 : 1.74;
      const y = height + 0.68 + (i % 3) * 0.61;
      const branch = new Vector3(x + Math.sin(angle) * radius, y, z + Math.cos(angle) * radius);
      draw.beam(new Vector3(x, 2.27 + i * 0.1, z), branch, 0.36, 0.13, '#805D43');
      draw.crown(branch.add(new Vector3(0, 0.48, 0)), new Vector3(1.83, 1.58, 1.53), angle, tones[i % tones.length]);
    }
  }

  for (const { x, z, width, height } of parkPlanters) {
    draw.cylinder(x, 0.05, z, width * 0.69, width * 0.91, height - 0.05, stone, 8);
    draw.cylinder(x, height - 0.12, z, width * 0.94, width, 0.12, trim, 8);
    draw.cylinder(x, height, z, width * 0.81, width * 0.81, 0.013, '#766953', 8);
    for (let i = 0; i < 6; i++) {
      const angle = i * 2.4;
      const d = i % 2 ? 0.33 : 0.23;
      const stem = new Vector3(x + Math.sin(angle) * d, 0.81 + (i % 3) * 0.07, z + Math.cos(angle) * d);
      draw.beam(new Vector3(x, height, z), stem, 0.045, 0.034, '#476B42');
      draw.crown(stem, new Vector3(0.16, 0.26, 0.12), angle, i % 2 ? '#6CA45E' : '#548C4F');
      draw.crown(stem.add(new Vector3(0, 0.18, 0)), new Vector3(0.12, 0.073, 0.12), angle,
        ['#E89968', '#E9CA72', '#F2E2B9'][i % 3]);
    }
  }

  for (const { x, z, width, height } of parkBollards) {
    draw.cylinder(x, 0.054, z, width, width, height - 0.05, metal, 8);
    for (const y of [0.61, 0.69]) light.cylinder(x, y, z, width + 0.007, width + 0.007, 0.035, '#F5ECC3', 8);
  }
}

function benches(draw: Geometry) {
  for (const { collider, surfaceHeight } of parkBenches) {
    const part = localBox(collider);
    const { width, depth, height } = collider;
    for (const side of [-1, 1]) {
      const x = side * (width / 2 - 0.18);
      draw.box(part(x, 0.042, 0.07, 0.1, surfaceHeight - 0.1, 0.53), metal);
      draw.box(part(x, 0.048, -depth / 2 + 0.09, 0.1, height - 0.12, 0.095), metal);
      draw.box(part(x, surfaceHeight, -0.03, 0.12, 0.19, 0.43), metal);
    }
    for (let i = 0; i < 4; i++) draw.box(part(0, surfaceHeight - 0.072, -0.246 + i * 0.159,
      width, 0.072, 0.144), i % 2 ? '#A96E48' : '#BA8053');
    for (let i = 0; i < 3; i++) draw.box(part(0, height - 0.36 + i * 0.12, -depth / 2 + 0.03,
      width, 0.106, 0.09), i % 2 ? '#A96E48' : '#BA8053');
  }
}

function playground(draw: Geometry) {
  const { x, z, width, height } = parkSwing;
  draw.tile(x, 0.026, z, width + 0.45, 0.028, 4.4, '#C0B684');
  draw.tile(x, 0.053, z, width + 0.25, 0.012, 4.2, '#80AD6C');
  draw.beam(new Vector3(x - width / 2, height, z), new Vector3(x + width / 2, height, z), 0.17, 0.17, '#E8E6D7', 8);
  for (const post of parkSwingPosts) {
    draw.beam(new Vector3(post.x, 0.06, post.z), new Vector3(post.x, height, z), 0.18, 0.16, '#E8E6D7', 8);
    draw.cylinder(post.x, 0.03, post.z, 0.4, 0.38, 0.1, '#ACA899', 8);
  }
  for (const seat of parkSwingSeats) {
    draw.tile(seat.x, seat.surfaceHeight - 0.095, seat.z, seat.collider.width, 0.095,
      seat.collider.depth, '#354A4C');
    for (const side of [-1, 1]) {
      const end = seat.x + side * (seat.collider.width / 2 - 0.09);
      draw.beam(new Vector3(end, seat.surfaceHeight, seat.z), new Vector3(end, height - 0.08, seat.z),
        0.026, 0.026, '#708583', 5);
      draw.cylinder(end, height - 0.095, seat.z, 0.12, 0.12, 0.11, metal, 8);
    }
  }
}

function pool(draw: Geometry, water: Geometry) {
  const { minX, maxX, minZ, maxZ } = parkPoolBounds;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const x = (minX + maxX) / 2;
  const z = (minZ + maxZ) / 2;
  const border = 0.76;
  draw.tile(x, 0.027, z, width + border * 2, 0.097, depth + border * 2, '#D5E0DC');
  for (const side of [-1, 1]) {
    draw.tile(x + side * (width + 0.16) / 2, 0.116, z, 0.16, 0.035, depth + 0.32, trim);
    draw.tile(x, 0.116, z + side * (depth + 0.16) / 2, width, 0.035, 0.16, trim);
  }
  water.tile(x, 0.123, z, width, 0.013, depth, '#54BBD6');
  for (let lane = 0; lane < 4; lane++) {
    water.tile(x, 0.136, z - 4.08 + lane * 2.56, width - 1.04, 0.007, 0.14, '#359BB9');
  }
  for (let i = 0; i < 27; i++) {
    const rippleX = minX + 0.6 + (i * 2.714) % (width - 1.2);
    const rippleZ = minZ + 0.6 + (i * 5.179) % (depth - 1.2);
    water.tile(rippleX, 0.14, rippleZ, 0.25 + (i % 5) * 0.18, 0.005, 0.024, i % 3 ? '#88D2DF' : '#A2E1E9', 0.19);
  }

  for (const side of [-1, 1]) {
    const railZ = z + 2.7 + side * 0.48;
    const postBottom = new Vector3(maxX + 0.53, 0.12, railZ);
    const postTop = new Vector3(maxX + 0.53, 0.91, railZ);
    const bend = new Vector3(maxX + 0.16, 0.91, railZ);
    const railEnd = new Vector3(maxX - 0.28, 0.21, railZ);
    draw.beam(postBottom, postTop, 0.073, 0.073, '#819FA1');
    draw.beam(postTop, bend, 0.073, 0.073, '#819FA1');
    draw.beam(bend, railEnd, 0.073, 0.073, '#819FA1');
  }
}

function slide(draw: Geometry) {
  const { x, baseZ, width, top } = parkPoolSlide;
  const highZ = parkSlideChute.z + parkSlideChute.depth / 2;
  const lowZ = parkSlideChute.z - parkSlideChute.depth / 2;
  const lowY = parkSlideChute.y;
  function strip(left: number, right: number, rise: number, color: string) {
    draw.add(surface([
      left, lowY + rise, lowZ, right, lowY + rise, lowZ,
      right, top + rise, highZ, left, top + rise, highZ,
    ], [0, 1, 2, 0, 2, 3]), color);
  }
  strip(x - width / 2, x + width / 2, 0, blue);
  draw.tile(x, top - 0.1, baseZ, width, 0.1, parkSlideDeck.depth, '#416D84');
  for (const step of parkPoolStairs) {
    draw.tile(x, step.height - 0.16, step.z, step.width, 0.16, step.depth, '#829A9D');
    draw.tile(x, step.height - 0.022, step.z + step.depth / 2 - 0.021, step.width, 0.022, 0.042, '#E4D8A9');
  }
  for (const side of [-1, 1]) {
    const edgeX = x + side * width / 2;
    const railX = edgeX + side * 0.1;
    const first = parkPoolStairs[0];
    draw.beam(new Vector3(edgeX, lowY + 0.12, lowZ), new Vector3(edgeX, top + 0.12, highZ), 0.23, 0.23, '#5CB8DB', 8);
    draw.tile(edgeX, lowY, lowZ, 0.13, 0.13, 0.22, '#5CB8DB');
    for (const supportZ of [baseZ, baseZ + 2.35, highZ - 2.75]) {
      const supportHeight = top - Math.abs(supportZ - baseZ) * 0.45;
      draw.cylinder(railX, 0.115, supportZ, 0.15, 0.15, supportHeight, red, 8);
    }
    draw.beam(new Vector3(railX, 0.85, first.z), new Vector3(railX, top + 0.8, baseZ + 0.68), 0.095, 0.095, red, 8);
    draw.beam(new Vector3(railX, top + 0.8, baseZ + 0.68), new Vector3(railX, top + 0.8, highZ), 0.095, 0.095, red, 8);
    draw.cylinder(railX, top, highZ, 0.095, 0.095, 0.8, red, 8);
  }
}

export function buildPark(scene: Scene): void {
  const solid = geometry();
  const water = geometry();
  const lights = geometry();
  paving(solid);
  garden(solid, lights);
  fountain(solid, water, lights);
  benches(solid);
  playground(solid);
  pool(solid, water);
  slide(solid);
  solid.finish(scene, 'town-park');
  water.finish(scene, 'town-park-water', '#142C33');
  lights.finish(scene, 'town-park-lights', '#4A4331');
  buildJets(scene);
}
