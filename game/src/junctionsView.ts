import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { arches, crossings, junctionWalls, portal, rises, signals, signs } from './junctions';
import { buildLabels } from './labelsView';
import { roadNodes } from './roads';
import { localBox, type WallBox } from './structures';

const white = '#F6F5EC';
const steel = '#46505A';
const yellow = '#F5CF52';

export function buildJunctions(scene: Scene) {
  const pieces: VertexData[] = [];
  function draw(box: WallBox, hex: string, grade = 0, roll = 0) {
    const { width, depth, height, yaw, x, y, z } = box;
    const color = Color4.FromHexString(hex + 'FF');
    const part = CreateBoxVertexData({ width, depth, height, faceColors: Array(6).fill(color) });
    // У клина поднимается только верхняя грань. У покрытия и разметки
    // сдвигаем обе грани, сохраняя толщину вдоль всего подъёма.
    if (box.surface === 'ramp' || grade) {
      const vertices = part.positions!;
      for (let i = 1; i < vertices.length; i += 3) {
        if (box.surface === 'ramp' && vertices[i] > 0) vertices[i] = vertices[i + 1] * height / depth;
        else vertices[i] += vertices[i + 1] * grade;
      }
      VertexData.ComputeNormals(vertices, part.indices!, part.normals!);
    }
    const transform = Matrix.RotationYawPitchRoll(yaw, 0, roll).setTranslationFromFloats(x, y + height / 2, z);
    pieces.push(part.transform(transform));
  }

  for (const part of junctionWalls) {
    const sign = signs.find(sign => sign.x === part.x && sign.z === part.z);
    draw(sign ? { ...part, height: sign.y - part.y } : part, part.color);
  }
  for (const ramp of rises) {
    const box = localBox(ramp);
    const grade = ramp.height / ramp.depth;
    const road = ramp.width - 2 * ramp.sidewalk;
    for (const side of [-1, 1]) {
      draw(box(side * (road + ramp.sidewalk) / 2, ramp.height / 2, 0, ramp.sidewalk, 0.025, ramp.depth), '#B8BDC5', grade);
      if (ramp.lanes === 4) draw(box(side * 0.2, ramp.height / 2, 0, 0.18, 0.02, ramp.depth), yellow, grade);
    }
    for (let d = 2; d <= ramp.depth - 1.5; d += 6) {
      const offsets = ramp.lanes === 4 ? [-road / 4, road / 4] : [0];
      for (const u of offsets) draw(box(u, d * grade, d - ramp.depth / 2, 0.18, 0.02, 3), white, grade);
    }
  }

  for (const arch of arches) {
    const box = localBox({ ...arch, y: 0, yaw: 0 });
    const span = 9.5;
    const angle = Math.PI / 12;
    for (let i = 0; i < 12; i++) {
      const a = (i + 0.5) * angle;
      const x = span * Math.cos(a);
      const y = 4 + span * Math.sin(a);
      draw(box(x, y - 0.54, 0, 2.68, 1.08, 1.5), white, 0, a - Math.PI / 2);
    }
  }

  const tunnel = localBox({ ...portal, y: 0, yaw: 0 });
  for (const x of [0, 31]) draw(tunnel(x, 4.18, 0, 0.45, 0.77, 20.4), '#CDD1D5');
  for (let x = 2; x < 31; x += 4.5) draw(tunnel(x, 4.38, 0, 0.65, 0.07, 1.8), '#FFF6CC');

  for (const crossing of crossings) {
    const box = localBox(crossing);
    for (const side of [-1, 1]) {
      draw(box(0, 0.022, side * crossing.depth / 2, crossing.width, 0.018, 0.16), white);
      draw(box(6.72 * side, 0.022, 0, 1.44, 0.02, 1.44), '#E5A83A');
    }
  }
  signals.forEach((pole, i) => {
    const box = localBox(pole);
    draw(box(-2.7, 5.15, 0, 5.6, 0.15, 0.15), steel);
    draw(box(-5.14, 3.74, 0, 0.64, 1.42, 0.44), '#242A36');
    const lamps = i % 2 ? ['#FF433B', '#644626', '#134431'] : ['#672D2C', '#644626', '#39F58A'];
    lamps.forEach((color, j) => draw(box(-5.14, 4.76 - 0.44 * j, -0.24, 0.34, 0.3, 0.08), color));
  });

  // Пунктир кольца на углах поворачивает вместе с осью дороги.
  for (const xSide of [-1, 1]) {
    for (const zSide of [-1, 1]) {
      const x = roadNodes[xSide < 0 ? 'ring-rise-junction' : 'ring-tunnel-junction'].x;
      const z = roadNodes[zSide < 0 ? 'ring-airport-junction' : 'ring-hospital-junction'].z;
      for (const angle of [0.25, Math.PI / 4, Math.PI / 2 - 0.25]) {
        const center = {
          x: x - xSide * 5 * (1 - Math.cos(angle)), z: z - zSide * 5 * (1 - Math.sin(angle)),
          y: 0.021, yaw: -xSide * zSide * angle,
        };
        draw(localBox(center)(0, 0, 0, 0.18, 0.014, 1.55), yellow);
      }
    }
  }

  for (const sign of signs) draw(sign, '#186348');
  buildLabels(scene, 'street-signs', signs.map(sign => ({ ...sign, doubleSided: true })));
  const mesh = new Mesh('junctions', scene);
  pieces[0].merge(pieces.slice(1)).applyToMesh(mesh);
  const material = new StandardMaterial('junctions', scene);
  material.specularColor = Color3.Black();
  mesh.material = material;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
}
