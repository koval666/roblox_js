import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { RestPlace } from './rest';

export function buildRestPlaces(scene: Scene, places: readonly RestPlace[]): void {
  function material(name: string, color: string) {
    const result = new StandardMaterial(name, scene);
    result.diffuseColor = Color3.FromHexString(color);
    result.specularColor = Color3.Black();
    return result;
  }

  const wood = material('rest-wood', '#845242');
  const cushion = material('chair-cushion', '#4E8184');
  const linen = material('bed-linen', '#FFF4DA');
  const quilt = material('bed-quilt', '#746A9B');
  const edging = material('bed-quilt-edging', '#A79ABF');

  for (const place of places) {
    const { id, surfaceHeight } = place;
    const { x, y, z, yaw, width, height, depth } = place.collider;
    const root = new TransformNode(id, scene);
    root.position.set(x, y, z);
    root.rotation.y = yaw;

    function box(name: string, surface: StandardMaterial, x: number, y: number, z: number,
      width: number, height: number, depth: number) {
      const mesh = CreateBox(`${id}-${name}`, { width, height, depth }, scene);
      mesh.parent = root;
      mesh.position.set(x, y, z);
      mesh.material = surface;
      mesh.isPickable = false;
    }

    const back = -depth / 2 + 0.065;
    if (place.kind === 'bed') {
      for (const side of [-1, 1]) {
        const x = side * (width / 2 - 0.1);
        box(`head-leg-${side}`, wood, x, 0.14, back, 0.17, 0.28, 0.13);
        box(`foot-leg-${side}`, wood, x, 0.14, depth / 2 - 0.14, 0.17, 0.28, 0.13);
      }
      box('headboard', wood, 0, (height + 0.2) / 2, back, width, height - 0.2, 0.13);
      box('frame', wood, 0, surfaceHeight - 0.26, 0.025, width, 0.2, depth - 0.09);
      box('mattress', linen, 0, surfaceHeight - 0.08, 0.055, width - 0.09, 0.16, depth - 0.19);
      box('pillow', linen, 0, surfaceHeight + 0.05, -0.73, width - 0.37, 0.1, 0.49);
      box('blanket', quilt, 0, surfaceHeight + 0.023, 0.41, width - 0.11, 0.046, 1.67);
      box('blanket-edge', edging, 0, surfaceHeight + 0.048, -0.37, width - 0.14, 0.018, 0.09);
      continue;
    }

    const legHeight = surfaceHeight - 0.14;
    for (const side of [-1, 1]) {
      const x = side * (width / 2 - 0.08);
      box(`front-leg-${side}`, wood, x, legHeight / 2, 0.14, 0.13, legHeight, 0.13);
      box(`back-post-${side}`, wood, x, height / 2, back, 0.13, height, 0.13);
    }
    box('seat-base', wood, 0, legHeight + 0.035, -0.13, width, 0.07, 0.7);
    box('seat', cushion, 0, surfaceHeight - 0.035, -0.11, width - 0.08, 0.07, 0.64);
    box('back-frame', wood, 0, height - 0.23, back, width, 0.44, 0.13);
    box('back-pad', cushion, 0, height - 0.23, back + 0.045, width - 0.25, 0.3, 0.085);
  }
}
