import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { buildLabels } from './labelsView';
import { geometry } from './parkView';
import {
  blockPlane, boardingDoor, cabinFloor, cabinSides, enginePositions, galleyCart, galleyCounter, galleyStart,
  planeBox, planeBulkheads, planeCeiling, planeFloor, planeLanding, planeSeats, planeSideWalls, planeSteps,
} from './plane';
import { localBox } from './structures';

const pearl = '#EAF4F5';
const silver = '#9AAEBC';
const slate = '#304B5F';
const teal = '#197E8C';
const navy = '#203950';
const amber = '#FFC664';
const glass = '#648B9C';
type Draw = ReturnType<typeof geometry>;
type Point = [x: number, y: number, z: number];

function point([u, y, w]: Point) {
  const { x, z } = planeBox(u, y, w, 0, 0, 0);
  return new Vector3(x, y, z);
}

function face(draw: Draw, vertices: Point[], color: string) {
  const positions = vertices.flatMap(vertex => point(vertex).asArray());
  const indices = vertices.slice(2).flatMap((_, i) => [0, i + 1, i + 2]);
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.normals = [];
  VertexData.ComputeNormals(positions, indices, data.normals);
  draw.add(data, color);
}

function prism(draw: Draw, top: Point[], bottom: Point[], color: string, underside: string) {
  face(draw, top, color);
  face(draw, [...bottom].reverse(), underside);
  for (let i = 0; i < top.length; i++) {
    const j = (i + 1) % top.length;
    face(draw, [top[j], top[i], bottom[i], bottom[j]], underside);
  }
}

function fuselage(draw: Draw) {
  // Обшивка проходит снаружи стен салона и поперечных перегородок.
  const side = cabinSides.x + 0.02;
  const front = boardingDoor.z - boardingDoor.width / 2;
  const back = boardingDoor.z + boardingDoor.width / 2;
  const profile = [
    [-1.36, 0.94], [-2.15, 1.15], [-2.59, 1.48], [-side, cabinFloor], [-side, 2.25],
    [-side, cabinSides.top], [-2.17, 4.63], [-1.27, 4.84], [1.27, 4.84], [2.17, 4.63],
    [side, cabinSides.top], [side, 2.25], [side, cabinFloor], [2.59, 1.48], [2.15, 1.15], [1.36, 0.94],
  ];
  const stations = [
    [-13.2, 0.13, 0.16, 2.02], [-12.62, 0.55, 0.51, 2.16], [-11.57, 0.81, 0.75, 2.54],
    [-10.0, 0.95, 0.95, 2.75], [cabinSides.front, 1, 1, 2.75], [front, 1, 1, 2.75],
    [back, 1, 1, 2.75], [cabinSides.back, 1, 1, 2.75], [11.32, 0.72, 0.76, 2.85], [13.1, 0.12, 0.18, 3.04],
  ];
  const rings = stations.map(([z, width, height, center]) =>
    profile.map(([x, y]): Point => [x * width, center + (y - 2.75) * height, z]));
  face(draw, [...rings[0]].reverse(), pearl);
  face(draw, rings[rings.length - 1], pearl);
  for (let ring = 0; ring < rings.length - 1; ring++) {
    const near = rings[ring];
    const far = rings[ring + 1];
    for (let i = 0; i < profile.length; i++) {
      const j = (i + 1) % profile.length;
      // Две боковые грани срезаны на всю ширину посадочной двери.
      if (stations[ring][0] === front && (i === 3 || i === 4)) continue;
      const stripe = i === 3 || i === 11;
      const belly = i < 3 || i > 11;
      const corners = [near[i], near[j], far[j], far[i]];
      face(draw, corners, stripe ? teal : belly ? silver : pearl);
      if ((ring === 1 || ring === 2) && [5, 6, 7, 8, 9].includes(i)) cockpitGlass(draw, corners);
    }
  }
}

function cockpitGlass(draw: Draw, [a, b, c, d]: Point[]) {
  // Оставляем тонкие окрашенные стойки между стёклами, повторяя скос носа.
  function blend(p: Point, q: Point, t: number): Point {
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  }
  const vertices = [[0.06, 0.08], [0.94, 0.08], [0.94, 0.94], [0.06, 0.94]].map(([u, v]): Point => {
    const [x, y, z] = blend(blend(a, b, u), blend(d, c, u), v);
    return [x * 1.003, y + 0.014, z - 0.016];
  });
  face(draw, vertices, navy);
}

function wings(draw: Draw) {
  for (const side of [-1, 1]) {
    const foil = (corners: Point[], thickness: number, color: string) => {
      const outline = corners.map(([x, y, z]): Point => [x * side, y, z]);
      if (side === -1) outline.reverse();
      prism(draw, outline, outline.map(([x, y, z]) => [x, y - thickness, z]), color, silver);
    };
    foil([[2.52, 2.52, -3.75], [11.86, 2.77, 1.08], [11.93, 2.76, 2.54], [2.52, 2.49, 3.23]], 0.25, pearl);
    foil([[11.22, 2.79, 0.78], [11.94, 2.8, 1.13], [11.96, 2.79, 2.53], [11.22, 2.78, 2.61]], 0.28, teal);
    foil([[0.78, 3.58, 8.3], [5.05, 3.77, 10.06], [5.12, 3.75, 11.0], [0.78, 3.55, 11.61]], 0.17, pearl);
    draw.box(planeBox(11.88 * side, 2.82, 1.33, 0.18, 0.1, 0.27), side > 0 ? '#E75A5C' : '#55B895');
  }
  const fin: Point[] = [[0.18, 3.26, 12.73], [0.18, 7.24, 11.66], [0.18, 7.38, 10.35], [0.18, 4.22, 7.7]];
  prism(draw, fin, fin.map(([, y, z]) => [-0.18, y, z]), teal, '#267D8F');
  for (const side of [-1, 1]) {
    const mark: Point[] = [[0.186 * side, 5.85, 9.67], [0.186 * side, 6.55, 10.49],
      [0.186 * side, 6.13, 11.86], [0.186 * side, 5.46, 10.94]];
    face(draw, side === -1 ? mark : mark.reverse(), amber);
  }
}

function undercarriage(draw: Draw) {
  for (const x of enginePositions) {
    draw.beam(point([x, 1.43, -2.87]), point([x, 1.43, -2.55]), 1.66, 1.92, silver, 20);
    draw.beam(point([x, 1.43, -2.56]), point([x, 1.43, 0.24]), 1.92, 1.76, pearl, 20);
    draw.beam(point([x, 1.43, 0.23]), point([x, 1.43, 0.97]), 1.76, 1.03, silver, 20);
    draw.beam(point([x, 1.43, -2.879]), point([x, 1.43, -2.72]), 1.39, 1.41, navy, 20);
    draw.beam(point([x, 1.43, -3.02]), point([x, 1.43, -2.878]), 0.27, 0.56, silver, 12);
    draw.beam(point([x, 1.43, 0.981]), point([x, 1.43, 1.08]), 0.8, 0.75, slate, 16);
    draw.box(planeBox(x, 1.95, -0.7, 0.38, 0.47, 1.75), silver);
  }
  for (const [x, z, axle] of [[0, -8.85, 0.42], [-2.01, 2.61, 0.58], [2.01, 2.61, 0.58]]) {
    draw.beam(point([x, axle, z]), point([x * 0.91, 1.72, z + 0.25]), 0.22, 0.26, silver);
    draw.beam(point([x - 0.57, axle, z]), point([x + 0.57, axle, z]), 0.12, 0.12, slate);
    for (const side of [-1, 1]) {
      const hub = x + side * 0.45;
      draw.beam(point([hub - 0.16, axle, z]), point([hub + 0.16, axle, z]), 2 * axle - 0.035, 2 * axle - 0.035, navy, 14);
      draw.beam(point([hub - 0.167, axle, z]), point([hub + 0.167, axle, z]), axle * 0.92, axle * 0.92, silver, 12);
    }
  }
}

function stairs(draw: Draw) {
  // Коллайдер трапа заходит в салон, настил заканчивается у кромки пола.
  const overlap = planeLanding.width / 2 - (Math.abs(planeLanding.x - blockPlane.x) - cabinSides.x);
  const landing = localBox(planeLanding)(-overlap / 2, 0, 0, planeLanding.width - overlap, planeLanding.height, planeLanding.depth);
  const parts = [...planeSteps, landing];
  for (const part of parts) {
    const box = localBox(part);
    draw.box(part, silver);
    draw.box(box(0, part.height, 0, part.width - 0.015, 0.018, part.depth - 0.13), slate);
    draw.box(box(-part.width / 2 + 0.025, part.height, 0, 0.05, 0.022, part.depth - 0.14), amber);
  }
  for (const side of [-1, 1]) {
    const z = planeLanding.z + side * (planeLanding.depth / 2 - 0.055);
    const rail = ({ x, y, height }: typeof planeLanding, offset = 0) => new Vector3(x + offset, y + height + 0.9, z);
    for (const [i, part] of parts.entries()) {
      if (i % 2 !== 0 && part !== landing) continue;
      const from = new Vector3(part.x, part.y + part.height, z);
      draw.beam(from, rail(part), 0.068, 0.068, silver);
      if (i === 0) continue;
      draw.beam(rail(parts[i - 2]), rail(part), 0.078, 0.078, pearl);
    }
    draw.beam(rail(landing), rail(landing, -landing.width / 2), 0.078, 0.078, pearl);
    draw.beam(new Vector3(landing.x, 0.04, z), new Vector3(landing.x, landing.y, z), 0.12, 0.12, slate);
  }
}

function cabin(draw: Draw) {
  for (const part of [...planeSideWalls, ...planeBulkheads]) draw.box(part, '#D4E4E9');
  draw.box({ ...planeCeiling, width: planeCeiling.width - 0.12, height: 0.04 }, '#D4E4E9');
  draw.box(planeFloor, slate);
  draw.box(planeBox(0, cabinFloor + 0.002, -0.62, 1.82, 0.009, 13.5), '#487B90');
  draw.box(planeBox(0, cabinFloor + 0.004, 8, 4.57, 0.009, 2.84), '#798D9A');
  for (const side of [-1, 1]) {
    const edge = cabinSides.x;
    for (const z of [-4.21, -2.65, -1.45, -0.25, 0.95, 2.15, 3.35, 4.55, 5.75]) {
      for (const x of [edge + 0.014, edge - 0.208]) {
        draw.box(planeBox(x * side, 2.83, z, 0.05, 0.72, 0.69), slate);
        const inset = x > edge ? 0.028 : -0.028;
        draw.box(planeBox((x + inset) * side, 2.93, z, 0.02, 0.51, 0.49), glass);
      }
    }
    for (const z of [-1.51, 0.9, 3.31]) {
      draw.box(planeBox(side * 2.04, 3.91, z, 0.9, 0.3, 2.29), pearl);
      draw.box(planeBox(side * 1.57, 3.96, z, 0.085, 0.16, 2.26), '#A7BBC7');
    }
    draw.box(planeBox(side * 0.48, cabinSides.top - 0.04, 0.15, 0.12, 0.04, 15.65), '#FFF4C8');
  }
  const edge = -cabinSides.x;
  for (const side of [-1, 1]) {
    draw.box(planeBox(edge, cabinFloor, boardingDoor.z + side * boardingDoor.width / 2, 0.12, boardingDoor.height, 0.055), amber);
  }
  draw.box(planeBox(edge, cabinSides.top, boardingDoor.z, 0.12, 0.055, boardingDoor.width + 0.06), amber);
  for (const { collider, surfaceHeight } of planeSeats) {
    const box = localBox(collider);
    const { width, depth, height } = collider;
    draw.box(box(0, 0, 0, 0.63, surfaceHeight - 0.075, 0.68), slate);
    draw.box(box(0, surfaceHeight - 0.12, 0, width - 0.13, 0.12, depth - 0.1), teal);
    draw.box(box(0, surfaceHeight - 0.015, -depth / 2 + 0.09, width - 0.14, height - surfaceHeight, 0.18), navy);
    draw.box(box(0, height - 0.25, -depth / 2 + 0.18, width - 0.3, 0.23, 0.065), '#C2E5E7');
    for (const side of [-1, 1]) {
      draw.box(box(side * 0.48, 0.61, -0.14, 0.08, 0.17, 0.075), silver);
      draw.box(box(side * 0.48, 0.75, 0, 0.086, 0.058, 0.7), slate);
    }
  }
}

function galley(draw: Draw) {
  const box = localBox(galleyCounter);
  draw.box(galleyCounter, '#A8BDC9');
  draw.box(box(0, 1.01, 0, 1.18, 0.08, 1.98), pearl);
  draw.box(box(-0.58, 0.16, -0.43, 0.045, 0.65, 0.76), slate);
  draw.box(box(-0.61, 0.26, -0.43, 0.035, 0.41, 0.58), navy);
  draw.box(box(-0.63, 0.73, -0.43, 0.04, 0.068, 0.53), silver);
  draw.box(box(0.09, 1.09, 0.42, 0.72, 0.021, 0.65), glass);
  draw.box(box(0.29, 1.1, 0.42, 0.082, 0.22, 0.09), silver);
  draw.box(box(0.2, 1.26, 0.42, 0.28, 0.06, 0.085), silver);
  draw.box(box(0.14, 1.82, 0, 0.86, 0.41, 1.86), pearl);
  draw.box(box(-0.305, 1.94, 0, 0.035, 0.075, 1.55), slate);

  const cart = localBox(galleyCart);
  draw.box(cart(0, 0.16, 0, galleyCart.width - 0.06, 0.75, galleyCart.depth - 0.09), silver);
  draw.box(cart(0, galleyCart.height - 0.04, 0, galleyCart.width + 0.045, 0.043, galleyCart.depth + 0.04), pearl);
  draw.box(cart(0.556, 0.27, 0, 0.035, 0.53, 1.21), slate);
  draw.box(cart(0.584, 0.77, 0, 0.055, 0.082, 0.98), amber);
}

export function buildPlane(scene: Scene) {
  const draw = geometry();
  fuselage(draw);
  wings(draw);
  undercarriage(draw);
  stairs(draw);
  cabin(draw);
  galley(draw);
  draw.finish(scene, blockPlane.id);

  const exit = planeBox(-1.25, cabinSides.top - 0.3, -5.12, 1.06, 0.26, 0);
  exit.yaw += Math.PI;
  buildLabels(scene, 'airport-plane-signs', [
    { ...exit, label: 'Выход' },
    { ...planeBox(1.72, cabinSides.top - 0.3, galleyStart - 0.11, 1.34, 0.26, 0), label: 'Кухня', background: slate },
  ]);
}
