import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { buildLabels } from './labelsView';
import { geometry } from './parkView';
import {
  prison, prisonApproach, prisonBox, prisonCanteenTables, prisonCellEntries, prisonCellFrames, prisonCellGrilles,
  prisonCellSinks, prisonFence, prisonFloor, prisonOfficeCabinet, prisonOfficeDesk, prisonPartitions,
  prisonPlanters, prisonReceptionDesk, prisonRoof, prisonSeats, prisonServingCounter, prisonShell,
  prisonWindows, prisonYard, prisonYardPath, prisonYardTables,
} from './prison';
import type { RestPlace } from './rest';
import { localBox, type WallBox } from './structures';

type Geometry = ReturnType<typeof geometry>;

const charcoal = '#3D4B51';
const steel = '#718389';
const stone = '#A8B0AD';
const teal = '#4E7377';
const ash = '#DDDCD2';
const yellow = '#BEA379';

function structure(draw: Geometry, glass: Geometry) {
  for (const wall of prisonShell) draw.box(wall, stone);
  for (const wall of prisonPartitions) draw.box(wall, '#D2D3CB');
  for (const floor of [prisonApproach, prisonYardPath]) draw.box(floor, '#CED1C9');
  draw.box(prisonFloor, '#B6B9B1');
  draw.box(prisonYard, '#A4ACA0');
  draw.box(prisonRoof, charcoal);
  draw.box(prisonBox(0, 4.57, 0, 28.65, 0.19, 23.04), steel);
  draw.box(prisonBox(0, 3.57, -11.79, 7.15, 0.21, 1.87), charcoal);
  draw.box(prisonBox(0, 3.547, -12.16, 4.7, 0.025, 0.13), '#EEE9CE');
  for (const x of [-8.8, 8.8]) {
    draw.box(prisonBox(x, 5.01, 5.4, 2.92, 0.32, 1.62), steel);
    draw.box(prisonBox(x, 5.33, 5.4, 3.1, 0.12, 1.8), charcoal);
  }
  for (const z of [-11.21, 11.21]) {
    for (const x of [-7.75, 7.75]) draw.box(prisonBox(x, 0.045, z, 12.2, 0.68, 0.07), '#818C8A');
    for (const x of [-1.5, 1.5]) draw.box(prisonBox(x, 0.04, z * 0.981, 0.1, 3.0, 0.46), charcoal);
    draw.box(prisonBox(0, 2.99, z * 0.981, 3.08, 0.12, 0.46), charcoal);
  }

  for (const pane of prisonWindows) {
    const box = localBox(pane);
    const { width, height, depth } = pane;
    for (const x of [-width / 2 + 0.05, 0, width / 2 - 0.05]) {
      draw.box(box(x, 0, 0, 0.1, height, depth + 0.18), charcoal);
    }
    for (const y of [0, height - 0.095]) draw.box(box(0, y, 0, width, 0.095, depth + 0.18), charcoal);
    draw.box(box(0, -0.036, 0, width + 0.08, 0.046, depth + 0.24), steel);
    glass.box(box(0, 0.025, 0, width - 0.08, height - 0.05, 0.022), '#7DA0A3');
  }
  for (const frame of prisonCellFrames) draw.box(frame, charcoal);
  for (const grille of prisonCellGrilles) {
    const box = localBox(grille);
    for (const z of [-0.47, -0.235, 0, 0.235, 0.47]) draw.box(box(0, 0, z, 0.08, grille.height, 0.061), charcoal);
    for (const y of [0, 0.81, 1.6, grille.height - 0.07]) draw.box(box(0, y, 0, 0.08, 0.07, grille.depth), charcoal);
  }

  for (const x of [-1.91, 1.91]) draw.box(prisonBox(x, 0.041, 2.9, 0.07, 0.006, 15.18), yellow);
  draw.box(prisonBox(0, 0.041, -9.9, 2.75, 0.006, 1.7), '#566761');
  for (const z of [-7.7, -1.5, 4.3, 9.3]) {
    draw.box(prisonBox(0, 4.5, z, 2.65, 0.2, 0.27), steel);
    draw.box(prisonBox(0, 4.489, z, 2.48, 0.02, 0.22), '#FFF3D1');
  }
}

function table(draw: Geometry, bounds: WallBox, finish: string) {
  const { width, height, depth } = bounds;
  const box = localBox(bounds);
  for (const side of [-1, 1]) {
    draw.box(box(side * (width / 2 - 0.2), 0, 0, 0.11, height - 0.07, depth * 0.67), steel);
  }
  draw.box(box(0, height - 0.09, 0, width, 0.09, depth), finish);
}

function seat(draw: Geometry, { collider, kind, surfaceHeight, id }: RestPlace) {
  const { width, height, depth } = collider;
  const box = localBox(collider);
  const leg = surfaceHeight - 0.12;
  for (const x of [-width / 2 + 0.15, width / 2 - 0.15]) {
    for (const z of [-depth / 2 + 0.12, depth / 2 - 0.12]) draw.box(box(x, 0, z, 0.11, leg, 0.1), steel);
  }
  if (kind === 'bed') {
    draw.box(box(0, leg - 0.08, 0, width, 0.08, depth), steel);
    draw.box(box(0, leg, 0, width - 0.08, 0.12, depth - 0.1), ash);
    draw.box(box(0, surfaceHeight, 0.38, width - 0.08, 0.045, depth - 0.91), '#8A9C8D');
    draw.box(box(0, surfaceHeight, -0.84, width - 0.37, 0.085, 0.45), '#F1EFE2');
    draw.box(box(0, 0.31, -depth / 2 + 0.06, width, height - 0.31, 0.12), steel);
    return;
  }
  const outdoors = id.includes('-yard-');
  draw.box(box(0, leg, 0, width, 0.12, depth), outdoors ? '#93775C' : teal);
  if (!outdoors) {
    draw.box(box(0, surfaceHeight, -depth / 2 + 0.065, width, height - surfaceHeight, 0.13), charcoal);
    draw.box(box(0, surfaceHeight + 0.09, -depth / 2 + 0.15, width - 0.13, height - surfaceHeight - 0.16, 0.07), teal);
  }
}

function furniture(draw: Geometry) {
  for (const [counter, color] of [[prisonReceptionDesk, teal], [prisonServingCounter, ash]] as const) {
    const box = localBox(counter);
    draw.box({ ...counter, height: counter.height - 0.08 }, color);
    draw.box(box(0, counter.height - 0.08, 0, counter.width + 0.04, 0.08, counter.depth + 0.04), steel);
  }
  const reception = localBox(prisonReceptionDesk);
  draw.box(reception(-1.16, 1.08, 0.12, 0.14, 0.22, 0.16), charcoal);
  draw.box(reception(-1.16, 1.23, 0.12, 0.68, 0.39, 0.07), charcoal);
  draw.box(reception(0.93, 1.08, -0.06, 0.47, 0.024, 0.37), '#F3EFE1');
  table(draw, prisonOfficeDesk, '#94775E');
  draw.box(localBox(prisonOfficeDesk)(-0.63, 0.91, 0.18, 0.52, 0.023, 0.33), '#E3DDC0');
  draw.box(prisonOfficeCabinet, steel);
  const cabinet = localBox(prisonOfficeCabinet);
  for (const y of [0.24, 0.70, 1.16]) {
    draw.box(cabinet(0.595, y, 0, 0.023, 0.403, 1.48), '#9DA5A1');
    draw.box(cabinet(0.615, y + 0.21, 0, 0.05, 0.043, 0.37), charcoal);
  }
  for (const sink of prisonCellSinks) {
    const box = localBox(sink);
    draw.box({ ...sink, height: 0.91, width: 0.42 }, steel);
    draw.box(box(0, 0.91, 0, sink.width, 0.12, sink.depth), ash);
    draw.box(box(0, 1.03, -0.28, 0.08, 0.13, 0.07), steel);
  }
  for (const bounds of prisonCanteenTables) table(draw, bounds, '#C6C8B6');
  for (const bounds of prisonYardTables) table(draw, bounds, '#93775C');
  for (const place of prisonSeats) seat(draw, place);

  const serving = localBox(prisonServingCounter);
  draw.box(serving(0, 1.06, -1.71, 0.47, 0.55, 0.6), teal);
  for (const z of [-0.5, 0.4, 1.3]) draw.box(serving(0.03, 1.06, z, 0.61, 0.08, 0.63), '#909F9E');
}

function outdoors(draw: Geometry) {
  for (const planter of prisonPlanters) {
    draw.box(planter, steel);
    const box = localBox(planter);
    for (const x of [-1.16, 0, 1.16]) {
      const at = box(x, 0.61, 0, 0, 0, 0);
      draw.crown(new Vector3(at.x, at.y, at.z), new Vector3(0.68, 0.45, 0.55), x, '#64905E');
    }
  }
  for (const fence of prisonFence) {
    const length = Math.max(fence.width, fence.depth);
    const onWidth = fence.width > fence.depth;
    const box = localBox(fence);
    for (const y of [0.14, 1.17, fence.height - 0.09]) {
      draw.box(box(0, y, 0, fence.width, 0.079, fence.depth), steel);
    }
    const spacing = Math.ceil(length / 0.49);
    for (let i = 0; i <= spacing; i++) {
      const offset = (i / spacing - 0.5) * (length - 0.12);
      const post = i % 8 === 0 || i === spacing;
      const thickness = post ? 0.14 : 0.043;
      draw.box(box(onWidth ? offset : 0, 0, onWidth ? 0 : offset, thickness,
        post ? fence.height : fence.height - 0.05, thickness), post ? charcoal : steel);
    }
  }
  for (const x of [-1.7, 1.7]) draw.box(prisonBox(x, 0.044, 17.3, 0.09, 0.007, 11.7), '#D3C7AA');
  for (const x of [-1.86, 1.86]) {
    for (const z of [-22.8, -18.5, -14.2]) draw.box(prisonBox(x, 0.041, z, 0.34, 0.007, 0.53), '#E0DBBF');
  }
}

function labels(scene: Scene, draw: Geometry) {
  const boards = [
    { ...prisonBox(0, 3.87, -11.24, 8.05, 0.66, 0.13), label: 'ТЮРЬМА', background: charcoal },
    { ...prisonBox(0, 3.117, -11.25, 3.65, 0.38, 0.10), label: 'Вход для посетителей', background: teal },
    { ...prisonBox(-7.04, 3.28, -4.83, 3.63, 0.38, 0.11), label: 'Приёмная', background: teal },
    { ...prisonBox(-2.36, 2.96, -2.0, 2.92, 0.39, 0.08), yaw: Math.PI, label: 'Кабинет начальника', background: teal },
    { ...prisonBox(-2.36, 2.96, 5.3, 2.67, 0.39, 0.08), yaw: Math.PI, label: 'Столовая', background: teal },
    { ...prisonBox(0, 3.19, 10.73, 2.32, 0.41, 0.09), label: 'Двор', background: teal },
    { ...prisonBox(0, 3.19, 11.25, 2.32, 0.41, 0.09), yaw: -Math.PI / 2, label: 'В корпус', background: teal },
    ...prisonCellEntries.map((z, i) => ({ ...prisonBox(2.35, 2.94, z, 1.92, 0.35, 0.08),
      yaw: 0, label: `Камера ${i + 1}`, background: charcoal })),
  ];
  for (const board of boards) draw.box(board, board.background);
  buildLabels(scene, `${prison.id}-signs`, boards);
}

export function buildPrison(scene: Scene): void {
  const draw = geometry();
  const glass = geometry();
  structure(draw, glass);
  furniture(draw);
  outdoors(draw);
  labels(scene, draw);
  draw.finish(scene, prison.id);
  glass.finish(scene, `${prison.id}-glass`).material!.alpha = 0.5;
}
