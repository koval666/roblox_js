import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { roadSurfaces, type RoadRect } from './roads';

export function buildRoads(scene: Scene) {
  const { asphalt, sidewalks, yellow, white } = roadSurfaces();
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  function add(rects: readonly RoadRect[], y: number, color: Color3) {
    for (const { minX, maxX, minZ, maxZ } of rects) {
      const n = positions.length / 3;
      positions.push(minX, y, minZ, maxX, y, minZ, maxX, y, maxZ, minX, y, maxZ);
      indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
      for (let i = 0; i < 4; i++) {
        normals.push(0, 1, 0);
        colors.push(color.r, color.g, color.b, 1);
      }
    }
  }

  add(asphalt, 0.01, Color3.FromHexString('#484E59'));
  add(sidewalks, 0.02, Color3.FromHexString('#B8BDC5'));
  add(yellow, 0.01, Color3.FromHexString('#F5CF52'));
  add(white, 0.01, Color3.FromHexString('#F6F3E8'));

  const material = new StandardMaterial('roads', scene);
  material.specularColor = Color3.Black();
  material.zOffset = -1;
  const mesh = new Mesh('roads', scene);
  mesh.isPickable = false;
  mesh.material = material;
  const data = new VertexData();
  data.positions = positions;
  data.normals = normals;
  data.colors = colors;
  data.indices = indices;
  data.applyToMesh(mesh);
  mesh.freezeWorldMatrix();
  return mesh;
}
