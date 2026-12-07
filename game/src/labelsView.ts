import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { CreatePlaneVertexData } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { localBox, type WallBox } from './structures';

type Label = WallBox & { label: string; background?: string; color?: string; doubleSided?: boolean };

// Все надписи группы используют одну текстуру и рисуются одним вызовом.
// Основа вывески остаётся видимой и в тестах NullEngine без canvas.
export function buildLabels(scene: Scene, name: string, labels: readonly Label[]) {
  if (!labels.length || typeof document === 'undefined') return;
  const cols = 4;
  const rows = 2 ** Math.ceil(Math.log2(Math.ceil(labels.length / cols)));
  const width = 512;
  const height = 96;
  const canvas = document.createElement('canvas');
  canvas.width = cols * width;
  canvas.height = rows * height;
  const ctx = canvas.getContext('2d')!;
  const texture = new DynamicTexture(name, canvas, scene, false);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const faces: VertexData[] = [];
  labels.forEach((label, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    ctx.fillStyle = label.background ?? '#186348';
    ctx.fillRect(col * width, row * height, width, height);
    ctx.fillStyle = label.color ?? '#FFFFFF';
    const aspect = label.width / label.height;
    ctx.save();
    ctx.translate((col + 0.5) * width, (row + 0.5) * height);
    ctx.scale(width / height / aspect, 1);
    ctx.font = 'bold 58px Arial, sans-serif';
    ctx.fillText(label.label, 0, 1, height * aspect * 0.94);
    ctx.restore();

    for (const side of label.doubleSided ? [-1, 1] : [-1]) {
      const face = CreatePlaneVertexData({ width: label.width, height: label.height });
      const uv = face.uvs!;
      for (let i = 0; i < uv.length; i += 2) {
        uv[i] = (col + (1 + uv[i] * (width - 2)) / width) / cols;
        uv[i + 1] = 1 - (row + (1 + (1 - uv[i + 1]) * (height - 2)) / height) / rows;
      }
      const { x, y, z } = localBox(label)(0, label.height / 2, side * (label.depth / 2 + 0.015), 0, 0, 0);
      const rotation = Matrix.RotationY(label.yaw + (side === 1 ? Math.PI : 0));
      faces.push(face.transform(rotation.setTranslationFromFloats(x, y, z)));
    }
  });
  texture.update();
  const mesh = new Mesh(name, scene);
  faces[0].merge(faces.slice(1)).applyToMesh(mesh);
  const material = new StandardMaterial(name, scene);
  material.diffuseTexture = texture;
  material.specularColor = Color3.Black();
  mesh.material = material;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
}
