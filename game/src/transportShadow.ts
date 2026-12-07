import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import { supportHeight } from './collision';
import { buildContactShadow } from './contactShadow';
import type { Pose } from './map';
import type { WallBox } from './structures';

// Только для сравнения двух проездов в режиме ?shadow-test.
export const withoutTransportShadows = new WeakSet<Scene>();

export function buildTransportShadow(
  scene: Scene, id: string, { width, depth }: WallBox, surfaces: readonly WallBox[],
) {
  const name = id + '-shade';
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = Color3.FromHexString('#202137');
  const shade = buildContactShadow(scene, name, material);
  const opacity = material.alpha;
  const center = { x: Infinity, y: Infinity, z: Infinity };
  let lastY = Infinity;
  return (pose: Pose) => {
    if (withoutTransportShadows.has(scene)) return shade.hide();
    // У стоящей техники и при вращении на месте опора не меняется.
    if (center.x !== pose.x || center.z !== pose.z || lastY !== pose.y) {
      center.x = pose.x;
      center.z = pose.z;
      lastY = pose.y;
      center.y = supportHeight(pose, surfaces);
    }
    const gap = Math.max(0, pose.y - center.y);
    if (gap >= depth) return shade.hide();
    material.alpha = opacity * (1 - gap / depth) ** 2;
    // Высота полёта влияет только на плотность. Допуск для проекции
    // покрывает скат под кузовом, но не соседний этаж или дорогу под мостом.
    shade.project(center, pose.yaw, width * 0.55, depth * 0.54, depth * 0.22);
  };
}
