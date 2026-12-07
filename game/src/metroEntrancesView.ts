import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { buildLabels } from './labelsView';
import { entranceDetails, entrances } from './metroEntrances';
import { geometry } from './parkView';
import { localBox, type WallBox } from './structures';

const canopy = '#20272D';
const steel = '#4B5864';
const paving = '#BCC3C5';
const light = '#FFF1D4';

function drawRamp(draw: ReturnType<typeof geometry>, { x, y, z, yaw, width, depth, height }: WallBox) {
  const data = CreateBoxVertexData({ width, depth, height });
  const positions = data.positions!;
  for (let i = 1; i < positions.length; i += 3) {
    if (positions[i] > 0) positions[i] = positions[i + 1] * height / depth;
  }
  VertexData.ComputeNormals(positions, data.indices!, data.normals!);
  draw.add(data.transform(Matrix.RotationY(yaw).setTranslationFromFloats(x, y + height / 2, z)), paving);
}

export function buildMetroEntrances(scene: Scene) {
  for (const detail of entranceDetails) {
    const { entrance, color, isDowntown, shell, posts, glass, nameplate, pad, paths, plaza, sideRails, guideStand, bins } = detail;
    const at = localBox(entrance);
    const draw = geometry();
    const lights = geometry();
    const panes = geometry();
    for (const part of shell) draw.box(part, canopy);
    for (const part of posts) draw.box(part, steel);
    draw.box(pad, paving);
    for (const part of paths) draw.box(part, '#987359');
    for (const part of plaza) {
      if (part.surface === 'ramp') drawRamp(draw, part);
      else draw.box(part, '#929CA2');
    }

    for (const part of glass) {
      const rail = localBox(part);
      panes.box(part, '#A3C5CE');
      draw.box(rail(0, -0.04, 0, 0.16, 0.09, part.depth), steel);
      draw.box(rail(0, part.height - 0.02, 0, 0.16, 0.075, part.depth), canopy);
    }
    for (const part of sideRails) {
      const rail = localBox(part);
      draw.box(rail(0, part.height - 0.06, 0, 0.12, 0.06, part.depth), steel);
      draw.box(rail(0, 0.36, 0, 0.075, 0.055, part.depth), steel);
      for (const z of [-part.depth / 2 + 0.06, 0, part.depth / 2 - 0.06]) {
        draw.box(rail(0, 0, z, 0.12, part.height, 0.12), steel);
      }
    }

    draw.box(nameplate, canopy);
    draw.box(at(0, 2.8, 0, nameplate.width + 0.04, 0.07, nameplate.depth + 0.025), color);
    draw.box(at(0, 2.58, 0.95, 6, 0.22, 0.032), canopy);
    if (!isDowntown) draw.box(at(0, 2.58, -0.95, 6, 0.22, 0.032), canopy);
    for (const z of [-0.54, 0.54]) {
      lights.box(at(0, 2.476, z, 5.56, 0.043, 0.07), light);
    }
    for (const side of [-1, 1]) {
      draw.box(at(side * 1.9, 0.035, -1.27, 1.8, 0.008, 0.083), color);
    }

    for (const bin of bins) {
      draw.cylinder(bin.x, bin.y, bin.z, bin.width - 0.04, bin.width - 0.02, 0.7, canopy);
      draw.cylinder(bin.x, bin.y + 0.68, bin.z, bin.width, bin.width, 0.055, steel);
      const lid = localBox(bin);
      draw.box(lid(0, 0.735, 0, 0.28, 0.05, 0.25), '#161A1E');
    }
    if (guideStand) {
      draw.box(guideStand.post, steel);
      draw.box(guideStand.case, canopy);
      const board = localBox(guideStand.case);
      draw.box(board(0, 0.05, -0.067, 0.72, 0.85, 0.02), '#E1E8E5');
      entrances.forEach(({ color: stripe }, line) => {
        const y = 0.71 - line * 0.177;
        draw.box(board(0, y, -0.082, 0.54, 0.034, 0.015), stripe);
        for (const x of [-0.21, 0, 0.21]) {
          draw.box(board(x, y - 0.014, -0.093, 0.045, 0.062, 0.012), '#35444F');
        }
      });
    }
    draw.finish(scene, `${entrance.id}-entrance`);
    panes.finish(scene, `${entrance.id}-glass`).material!.alpha = 0.52;
    lights.finish(scene, `${entrance.id}-lights`, '#C6C4AF');
  }
  buildLabels(scene, 'metro-entrance-labels', entranceDetails.map(({ nameplate }) => ({ ...nameplate, background: canopy })));
}
