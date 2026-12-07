import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { CreateCylinderVertexData } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { terrainWalls, trunk } from './terrain';

function pine(lower: string, upper: string) {
  function part(y: number, height: number, diameterBottom: number, diameterTop: number, hex: string) {
    const color = Color4.FromHexString(hex + 'FF');
    return CreateCylinderVertexData({
      height, diameterBottom, diameterTop, tessellation: 6, faceColors: [color, color, color],
    }).transform(Matrix.Translation(0, y + height / 2, 0));
  }
  return part(0, trunk.height, trunk.diameter, 0.5, '#865639').merge([
    part(3.1, 4.9, 4.8, 0, lower),
    part(5.4, 5.2, 3.8, 0, upper),
  ]);
}

export function buildTerrain(scene: Scene) {
  const pines = [pine('#206840', '#32884B'), pine('#377E37', '#579F39'), pine('#215A40', '#267657')];
  const trees = terrainWalls.map(({ x, y, z, height }, i) => {
    const scale = height / trunk.height;
    return pines[i % pines.length].clone().transform(
      Matrix.Scaling(scale, scale, scale).setTranslationFromFloats(x, y, z),
    );
  });
  // Один неподвижный меш с цветом вершин для всех деревьев.
  const mesh = new Mesh('terrain-trees', scene);
  trees[0].merge(trees.slice(1)).applyToMesh(mesh);
  const material = new StandardMaterial('pine', scene);
  material.specularColor = Color3.Black();
  mesh.material = material;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
}
