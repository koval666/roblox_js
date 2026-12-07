import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { cemeteryOpening } from './cemetery';
import { islandBounds, islandRows } from './island';
import { beachWidth } from './terrain';

type Row = typeof islandRows[number];
type Span = NonNullable<Row['main']>;

function inland(row: Span, width: number, farWidth = width) {
  const half = (row.end - row.start) / 2;
  return { start: row.start + Math.min(width, half), end: row.end - Math.min(farWidth, half) };
}

function lakeBank(row: Span) {
  // Песок сужается к концам озера вместе с зеркалом воды.
  const width = Math.min(2.5, (row.end - row.start) / 5);
  return { start: row.start - width, end: row.end + width };
}

function tip(a: Span, b: Span) {
  return a.start === a.end || b.start === b.end;
}

export function buildIsland(scene: Scene) {
  const { min, max } = islandBounds;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const grass = Color3.FromHexString('#83CC68');
  const sand = Color3.FromHexString('#F4D695');
  const sea = Color3.FromHexString('#38A9D9');
  const lake = Color3.FromHexString('#58CACE');

  for (let i = 1; i < islandRows.length; i++) {
    const a = islandRows[i - 1];
    const b = islandRows[i];
    function strip(color: Color3, leftA: number, rightA: number, leftB: number, rightB: number, xA = a.x, xB = b.x) {
      if (xA >= xB) return;
      const n = positions.length / 3;
      positions.push(xA, 0, leftA, xB, 0, leftB, xB, 0, rightB, xA, 0, rightA);
      for (let j = 0; j < 4; j++) colors.push(color.r, color.g, color.b, 1);
      if (leftB < rightB) indices.push(n, n + 1, n + 2);
      if (leftA < rightA) indices.push(n, n + 2, n + 3);
    }

    function mainlandGrass(leftA: number, rightA: number, leftB: number, rightB: number) {
      const { minX, maxX, minZ, maxZ } = cemeteryOpening;
      const from = Math.max(a.x, minX);
      const to = Math.min(b.x, maxX);
      if (from >= to || Math.max(leftA, leftB) > minZ || Math.min(rightA, rightB) < maxZ) {
        strip(grass, leftA, rightA, leftB, rightB);
        return;
      }
      const at = (start: number, end: number, x: number) => start + (end - start) * (x - a.x) / (b.x - a.x);
      const leftFrom = at(leftA, leftB, from);
      const rightFrom = at(rightA, rightB, from);
      const leftTo = at(leftA, leftB, to);
      const rightTo = at(rightA, rightB, to);
      strip(grass, leftA, rightA, leftFrom, rightFrom, a.x, from);
      strip(grass, leftFrom, minZ, leftTo, minZ, from, to);
      strip(grass, maxZ, rightFrom, maxZ, rightTo, from, to);
      strip(grass, leftTo, rightTo, leftB, rightB, to, b.x);
    }
    if (!a.main || !b.main) {
      strip(sea, min.z, max.z, min.z, max.z);
      continue;
    }
    strip(sea, min.z, a.main.start, min.z, b.main.start);
    const ma = inland(a.main, 6, beachWidth(a.x));
    const mb = inland(b.main, 6, beachWidth(b.x));
    strip(sand, a.main.start, ma.start, b.main.start, mb.start);
    strip(sand, ma.end, a.main.end, mb.end, b.main.end);
    if (a.lake && b.lake) {
      const bankA = lakeBank(a.lake);
      const bankB = lakeBank(b.lake);
      mainlandGrass(ma.start, bankA.start, mb.start, bankB.start);
      strip(sand, bankA.start, a.lake.start, bankB.start, b.lake.start);
      strip(lake, a.lake.start, a.lake.end, b.lake.start, b.lake.end);
      strip(sand, a.lake.end, bankA.end, b.lake.end, bankB.end);
      mainlandGrass(bankA.end, ma.end, bankB.end, mb.end);
    } else {
      if (tip(a.main, b.main)) strip(sand, ma.start, ma.end, mb.start, mb.end);
      else mainlandGrass(ma.start, ma.end, mb.start, mb.end);
    }
    if (a.islet && b.islet) {
      const ia = inland(a.islet, 4);
      const ib = inland(b.islet, 4);
      strip(sea, a.main.end, a.islet.start, b.main.end, b.islet.start);
      strip(sand, a.islet.start, ia.start, b.islet.start, ib.start);
      strip(tip(a.islet, b.islet) ? sand : grass, ia.start, ia.end, ib.start, ib.end);
      strip(sand, ia.end, a.islet.end, ib.end, b.islet.end);
      strip(sea, a.islet.end, max.z, b.islet.end, max.z);
    } else {
      strip(sea, a.main.end, max.z, b.main.end, max.z);
    }
  }

  const mesh = new Mesh('island', scene);
  const data = new VertexData();
  data.positions = positions;
  data.colors = colors;
  data.indices = indices;
  data.normals = [];
  VertexData.ComputeNormals(positions, indices, data.normals);
  data.applyToMesh(mesh);
  const material = new StandardMaterial('island', scene);
  material.specularColor = Color3.Black();
  mesh.material = material;
  return mesh;
}
