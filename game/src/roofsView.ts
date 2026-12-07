import type { Scene } from '@babylonjs/core/scene';
import { geometry } from './parkView';
import { roofAccess } from './roofs';
import { localBox } from './structures';

export function buildRoofs(scene: Scene) {
  const mesh = geometry();
  const steel = '#364350';
  for (const { ladder, top, helicopter, pad } of roofAccess) {
    const rungs = localBox(ladder);
    for (const sign of [-1, 1]) {
      mesh.box(rungs(sign * 0.59, 0, 0, 0.1, top + 1.12, 0.13), steel);
      mesh.box(rungs(sign * 0.59, top + 1, 0.36, 0.11, 0.12, 0.84), '#F7C34B');
      mesh.box(rungs(sign * 0.59, top, 0.75, 0.11, 1.1, 0.11), '#F7C34B');
    }
    for (let y = 0.3; y < top; y += 0.38) mesh.box(rungs(0, y, 0, 1.16, 0.075, 0.1), '#A8BCC9');
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      mesh.cylinder(pad.x + dx * (pad.width / 2 - 0.5), top + 0.03,
        pad.z + dz * (pad.depth / 2 - 0.5), 0.25, 0.19, 0.14, '#FC6A46');
    }
    if (!helicopter) continue;
    const box = localBox(helicopter);
    const paint = pad.id === 'town-hospital-pad' ? '#D9473A' : '#E1E9EE';
    const glass = '#284458';
    for (const side of [-1, 1]) {
      mesh.box(box(0, 0.05, side * 0.89, 4.65, 0.13, 0.14), steel);
      for (const x of [-1, 1]) mesh.box(box(x, 0.13, side * 0.89, 0.14, 0.55, 0.14), steel);
      mesh.box(box(-0.13, 1.26, side * 1.02, 2.9, 0.86, 0.08), glass);
      mesh.box(box(-0.59, 1.24, side * 1.03, 0.12, 0.94, 0.09), paint);
    }
    mesh.box(box(0, 0.55, 0, 3.9, 1.82, 2.02), paint);
    mesh.box(box(-1.97, 1.15, 0, 0.73, 0.96, 1.82), glass);
    mesh.box(box(-2.08, 0.73, 0, 0.72, 0.45, 1.88), paint);
    mesh.box(box(3, 1.47, 0, 2.8, 0.51, 0.53), paint);
    mesh.box(box(4.29, 1.66, 0, 0.47, 1.37, 0.23), paint);
    mesh.box(box(0, 2.37, 0, 0.17, 0.56, 0.17), steel);
    for (const yaw of [0.32, 1.89]) mesh.box({ ...box(0, 2.93, 0, 8.45, 0.08, 0.2), yaw }, steel);
  }
  mesh.finish(scene, 'rooftops');
}
