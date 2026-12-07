import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { cemetery, cemeteryCoffin, cemeteryExit, cemeteryOpening } from './cemetery';
import { buildLabels } from './labelsView';
import { geometry } from './parkView';
import { localBox } from './structures';

const stone = '#D5D3C5';
const darkStone = '#454843';
const earth = '#705849';
const brass = '#B49A66';
const signWood = '#34433B';

export function buildCemetery(scene: Scene) {
  const draw = geometry();
  const { id, lawn, edging, graves, sign, signPosts, trees } = cemetery;
  for (const piece of lawn) draw.box(piece, '#77B357');
  for (const piece of edging) draw.box(piece, darkStone);
  draw.box(sign, signWood);
  for (const post of signPosts) draw.box(post, darkStone);

  const labels: (typeof sign & { color?: string; doubleSided: boolean })[] = [{ ...sign, doubleSided: true }];
  for (const { marker, secret } of graves) {
    const at = localBox(marker);
    const { height, width, depth } = marker;
    draw.box(at(0, 0, 0, width + 0.25, 0.14, depth + 0.08), '#B8B7A9');
    draw.box(at(0, 0.14, 0, width, height - 0.34, depth), stone);
    draw.box(at(0, height - 0.2, 0, width * 0.86, 0.11, depth), stone);
    draw.box(at(0, height - 0.09, 0, width * 0.63, 0.09, depth), stone);
    if (secret) {
      const plaque = at(0, 0.27, -depth / 2, 0.94, 0.29, 0.029);
      draw.box(plaque, '#DCD9CA');
      labels.push({ ...plaque, label: 'I TOLD YOU I WAS SICK', background: '#DCD9CA', color: '#3E3C35', doubleSided: false });
    } else {
      draw.box(at(0, 0.006, -1.18, width + 0.22, 0.03, 1.4), '#846657');
      draw.box(at(0, 0.013, -1.2, width + 0.08, 0.045, 1.27), '#A08369');
      draw.box(at(0, height - 0.42, -depth / 2, width * 0.54, 0.042, 0.012), '#A7A599');
      draw.box(at(0, height - 0.53, -depth / 2, width * 0.37, 0.037, 0.012), '#A7A599');
    }
  }

  const { minX, maxX, minZ, maxZ } = cemeteryOpening;
  const edgeY = lawn[0].height - 0.005;
  for (const x of [minX - 0.07, maxX + 0.07]) {
    draw.tile(x, edgeY, (minZ + maxZ) / 2, 0.14, 0.056, maxZ - minZ, darkStone);
  }
  draw.tile((minX + maxX) / 2, edgeY, maxZ + 0.055, maxX - minX + 0.28, 0.056, 0.11, darkStone);
  draw.tile((minX + maxX) / 2, edgeY, minZ - 0.02, maxX - minX + 0.28, 0.034, 0.04, '#68635A');

  for (const [i, tree] of trees.entries()) {
    const { x, y, z, width, height } = tree;
    draw.cylinder(x, y, z, width, width * 0.65, height, '#745A45', 7);
    for (const side of [-1, 1]) {
      draw.beam(new Vector3(x, y + height * 0.65, z), new Vector3(x + side * 0.88, y + height + 0.05, z + side * 0.41),
        width * 0.45, width * 0.24, '#745A45');
      draw.crown(new Vector3(x + side * 0.82, y + height + 0.47, z + side * 0.41), new Vector3(1.38, 1.12, 1.29),
        side * 0.55, i ? '#527F47' : '#5C8D4B');
    }
    draw.crown(new Vector3(x + 0.09, y + height + 0.95, z - 0.2), new Vector3(1.48, 1.16, 1.37), 0.63, '#659651');
  }

  draw.finish(scene, id);
  buildLabels(scene, `${id}-labels`, labels);
}

const outline = [[-1.31, -0.3], [0.56, -0.57], [1.31, -0.35], [1.31, 0.35], [0.56, 0.57], [-1.31, 0.3]];

function coffinBand(draw: ReturnType<typeof geometry>, bottom: number, top: number, scale: number, topScale: number, color: string) {
  const { x, y, z } = cemeteryCoffin.coffin;
  const length = outline.length;
  const positions = [
    ...outline.flatMap(([u, v]) => [x + u * scale, y + bottom, z + v * scale]),
    ...outline.flatMap(([u, v]) => [x + u * topScale, y + top, z + v * topScale]),
  ];
  const indices: number[] = [];
  for (let i = 0; i < length; i++) {
    const next = (i + 1) % length;
    indices.push(i, next, i + length, next, next + length, i + length);
  }
  for (let i = 1; i < length - 1; i++) indices.push(length, length + i, length + i + 1);
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.normals = [];
  VertexData.ComputeNormals(positions, indices, data.normals);
  draw.add(data, color);
}

export function buildCemeteryCoffin(scene: Scene) {
  const draw = geometry();
  const lights = geometry();
  const { id, y, surfaces, shaftLining, chamberShell, coffin } = cemeteryCoffin;
  for (const piece of surfaces) draw.box(piece, '#6D6255');
  for (const piece of shaftLining) draw.box(piece, earth);
  for (const piece of chamberShell) draw.box(piece, '#706A61');

  const { x, z } = cemeteryExit;
  for (const side of [-1, 1]) draw.tile(x + side * 0.43, y + 0.06, z + 0.07, 0.077, 4.88, 0.095, '#8B7760');
  for (let rise = 0.32; rise <= 4.8; rise += 0.39) draw.tile(x, y + rise, z + 0.07, 0.86, 0.063, 0.081, brass);
  const exitSign = { ...localBox({ x, y, z, yaw: Math.PI })(0.77, 1.79, -0.02, 0.67, 0.22, 0.05),
    label: 'Выход', background: '#454843' };
  draw.box(exitSign, darkStone);

  for (const z of [93.6, 95.1, 96.6, 98.1, 99.6]) draw.tile(x, y + 0.004, z, 6.3, 0.007, 0.032, '#574E45');
  for (const z of [93.62, 96.55, 99.48]) {
    for (const side of [-1, 1]) draw.tile(x + side * 3.26, y, z, 0.13, 2.62, 0.25, '#84786A');
    draw.tile(x, y + 2.53, z, 6.64, 0.12, 0.25, '#84786A');
    draw.tile(x, y + 2.46, z, 0.94, 0.075, 0.2, darkStone);
    lights.tile(x, y + 2.4, z, 0.68, 0.068, 0.13, '#F1DCAB');
  }
  lights.tile(x + 0.82, y + 1.81, cemeteryOpening.minZ + 0.09, 0.12, 0.16, 0.073, '#E6C795');

  draw.tile(coffin.x, y, coffin.z, coffin.width, 0.21, coffin.depth, '#514B43');
  coffinBand(draw, 0.19, 0.63, 0.98, 1.0, '#65453A');
  coffinBand(draw, 0.61, 0.66, 1.0, 1.0, '#392B28');
  coffinBand(draw, 0.66, 0.78, 1.0, 0.87, '#765648');
  for (const side of [-1, 1]) {
    draw.beam(new Vector3(coffin.x + 0.4, y + 0.787, coffin.z + side * 0.15),
      new Vector3(coffin.x + 0.04, y + 0.787, coffin.z), 0.038, 0.038, brass, 4);
  }
  draw.tile(coffin.x + 0.37, y + 0.785, coffin.z, 0.034, 0.021, 0.31, brass);
  const plaque = { ...localBox(coffin)(0.35, 0.38, -0.577, 0.55, 0.18, 0.058),
    label: 'Agency', background: '#B49A66', color: '#252520' };
  draw.box(plaque, brass);

  draw.finish(scene, id);
  lights.finish(scene, `${id}-lights`, '#5D5241');
  buildLabels(scene, `${id}-labels`, [plaque, exitSign]);
}
