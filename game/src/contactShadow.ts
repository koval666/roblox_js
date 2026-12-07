import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { extractMinAndMaxIndexed } from '@babylonjs/core/Maths/math.functions';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';

type Point = Pick<Vector3, 'x' | 'y' | 'z'>;
type Face = { a: Point; b: Point; c: Point; dx: number; dz: number };
const chunkSize = 64 * 3;
const chunks = new WeakMap<AbstractMesh, ReturnType<typeof extractMinAndMaxIndexed>[]>();

// Плитка, краска, ступени и скосы кузова могут отличаться от опор для
// столкновений. Берём именно верхние грани модели, включая эти тонкие слои.
function receivers(scene: Scene, center: Point, radius: number, height: number, cars: boolean) {
  const faces: Face[] = [];
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const { x, y, z } = center;
  function outside(min: Point, max: Point) {
    return max.x < x - radius || min.x > x + radius || max.z < z - radius || min.z > z + radius
      || max.y < y - height || min.y > y + height;
  }
  for (const mesh of scene.meshes) {
    if (!mesh.isWorldMatrixFrozen && mesh.name !== 'ground' && mesh.name !== 'island'
      && !(cars && mesh.material?.name.startsWith('vehicle-'))) continue;
    const matrix = mesh.isWorldMatrixFrozen ? mesh.getWorldMatrix() : mesh.computeWorldMatrix(true);
    const { minimumWorld: min, maximumWorld: max } = mesh.getBoundingInfo().boundingBox;
    if (outside(min, max) || !mesh.isEnabled() || !mesh.isVisible || mesh.material?.alpha !== 1) continue;
    const p = mesh.getVerticesData('position');
    const indices = mesh.getIndices();
    if (!p || !indices) continue;
    const identity = matrix.isIdentity();
    // У квартала и дорог одна модель на множество объектов. Индексируем
    // группы треугольников в мировых координатах один раз для всех теней.
    let bounds = chunks.get(mesh);
    if (!bounds && identity && mesh.isWorldMatrixFrozen && indices.length > chunkSize) {
      bounds = [];
      for (let i = 0; i < indices.length; i += chunkSize) {
        bounds.push(extractMinAndMaxIndexed(p, indices, i, Math.min(chunkSize, indices.length - i)));
      }
      chunks.set(mesh, bounds);
    }
    for (let i = 0; i < indices.length; i += 3) {
      if (bounds && i % chunkSize === 0) {
        const { minimum, maximum } = bounds[i / chunkSize];
        if (outside(minimum, maximum)) {
          i += chunkSize - 3;
          continue;
        }
      }
      Vector3.FromArrayToRef(p, 3 * indices[i], a);
      Vector3.FromArrayToRef(p, 3 * indices[i + 1], b);
      Vector3.FromArrayToRef(p, 3 * indices[i + 2], c);
      if (!identity) {
        Vector3.TransformCoordinatesToRef(a, matrix, a);
        Vector3.TransformCoordinatesToRef(b, matrix, b);
        Vector3.TransformCoordinatesToRef(c, matrix, c);
      }
      if (Math.max(a.x, b.x, c.x) < x - radius || Math.min(a.x, b.x, c.x) > x + radius
        || Math.max(a.z, b.z, c.z) < z - radius || Math.min(a.z, b.z, c.z) > z + radius
        || Math.max(a.y, b.y, c.y) < y - height || Math.min(a.y, b.y, c.y) > y + height) continue;
      const area = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
      if (area < 1e-8) continue;
      const dx = ((b.y - a.y) * (c.z - a.z) - (c.y - a.y) * (b.z - a.z)) / area;
      const dz = ((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / area;
      if (dx * dx + dz * dz < 9) faces.push({ a: a.clone(), b: b.clone(), c: c.clone(), dx, dz });
    }
  }
  return faces;
}

// Отсечение выпуклого контура в плоскости XZ по одной полуплоскости.
function clip(src: number[], dest: number[], nx: number, nz: number, offset: number) {
  dest.length = 0;
  let x = src[src.length - 2], z = src[src.length - 1];
  let d = x * nx + z * nz + offset;
  for (let i = 0; i < src.length; i += 2) {
    const u = src[i], v = src[i + 1];
    const next = u * nx + v * nz + offset;
    if ((next < 0) !== (d < 0)) {
      const t = d / (d - next);
      dest.push(x + (u - x) * t, z + (v - z) * t);
    }
    if (next >= 0) dest.push(u, v);
    x = u;
    z = v;
    d = next;
  }
}

const circle = Array.from({ length: 20 }, (_, i) => {
  const angle = i * Math.PI / 10;
  return { x: Math.cos(angle), z: Math.sin(angle) };
});

export function buildContactShadow(scene: Scene, name: string, material: StandardMaterial, cars = false) {
  const mesh = new Mesh(name, scene);
  mesh.isPickable = false;
  mesh.material = material;
  material.disableLighting = true;
  material.emissiveColor.copyFrom(material.diffuseColor);
  material.alpha = 0.27;
  material.zOffsetUnits = -2;
  const outline: number[] = [], first: number[] = [], second: number[] = [];
  const triangles: number[] = [];
  let buffer = new Float32Array(0);
  let faces: Face[] = [];
  const center = new Vector3(Infinity, Infinity, Infinity);
  let reach = 0, rise = 0;
  let lastYaw = NaN, lastWidth = 0, lastDepth = 0, lastHeight = 0;

  function hide() {
    mesh.setEnabled(false);
    // За время поездки кузов мог переместиться.
    if (cars) center.y = Infinity;
  }

  function project({ x, y, z }: Point, yaw: number, width: number, depth: number, height: number) {
    if (mesh.isEnabled() && mesh.position.equalsToFloats(x, y, z) && lastYaw === yaw
      && width === lastWidth && depth === lastDepth && height === lastHeight) return;
    const radius = Math.max(width, depth);
    // Обновляем соседние грани с запасом в несколько шагов, а не каждый кадр.
    if (Math.max(Math.abs(x - center.x), Math.abs(z - center.z)) + radius > reach
      || Math.abs(y - center.y) + height > rise) {
      center.set(x, y, z);
      reach = radius + 2;
      rise = height + 1;
      faces = receivers(scene, center, reach, rise, cars);
    }
    mesh.position.set(x, y, z);
    lastYaw = yaw;
    lastWidth = width;
    lastDepth = depth;
    lastHeight = height;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    outline.length = triangles.length = 0;
    for (const p of circle) {
      outline.push(p.x * width * cos + p.z * depth * sin, p.z * depth * cos - p.x * width * sin);
    }
    function edge(src: number[], dest: number[], a: Point, b: Point) {
      const nx = a.z - b.z, nz = b.x - a.x;
      clip(src, dest, nx, nz, (x - a.x) * nx + (z - a.z) * nz);
    }
    for (const { a, b, c, dx, dz } of faces) {
      if (Math.max(a.x, b.x, c.x) < x - radius || Math.min(a.x, b.x, c.x) > x + radius
        || Math.max(a.z, b.z, c.z) < z - radius || Math.min(a.z, b.z, c.z) > z + radius) continue;
      const base = a.y - y + dx * (x - a.x) + dz * (z - a.z);
      if (Math.abs(base) > height + radius * (Math.abs(dx) + Math.abs(dz))) continue;
      edge(outline, first, a, b);
      if (!first.length) continue;
      edge(first, second, b, c);
      if (!second.length) continue;
      edge(second, first, c, a);
      if (!first.length) continue;
      clip(first, second, dx, dz, height + base);
      clip(second, first, -dx, -dz, height - base);
      function vertex(i: number) {
        const u = first[i], v = first[i + 1];
        triangles.push(u, base + dx * u + dz * v + 0.0005, v);
      }
      for (let i = 4; i < first.length; i += 2) {
        vertex(0);
        vertex(i - 2);
        vertex(i);
      }
    }
    mesh.setEnabled(triangles.length > 0);
    if (!triangles.length) return;
    if (triangles.length > buffer.length) {
      buffer = new Float32Array(Math.max(9 * 64, triangles.length * 2));
      mesh.setVerticesData('position', buffer, true);
      mesh.setIndices(Array.from({ length: buffer.length / 3 }, (_, i) => i));
    }
    // Единый subMesh использует границы всего буфера при сортировке
    // прозрачности. Неиспользуемые треугольники вырождаются в точку.
    buffer.set(triangles);
    buffer.fill(0, triangles.length);
    mesh.updateVerticesData('position', buffer, true);
  }
  return { project, hide };
}
