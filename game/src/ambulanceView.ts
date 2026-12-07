import type { Scene } from '@babylonjs/core/scene';
import { geometry } from './parkView';

export function buildAmbulanceBody(scene: Scene, id: string, paint: string) {
  const draw = geometry();
  const red = '#B24751';
  draw.tile(0, 0.38, 0, 2.02, 0.55, 4.63, paint);
  draw.tile(0, 0.47, -0.71, 2.1, 1.9, 3.26, paint);
  draw.tile(0, 2.37, -0.72, 2, 0.09, 3.12, '#E2E5DF');
  draw.tile(0, 0.68, 1.25, 1.92, 1.07, 1.46, paint);
  draw.tile(0, 0.92, 2, 1.95, 0.13, 0.68, paint);
  draw.tile(0, 1.20, 1.98, 1.70, 0.45, 0.075, '#456375');
  draw.tile(0, 1.70, 1.16, 1.91, 0.16, 1.65, paint);
  draw.tile(0, 2.45, 0.68, 1.42, 0.12, 0.23, '#325E83');
  draw.tile(0, 0.42, 2.33, 1.98, 0.16, 0.075, '#354D59');
  draw.tile(0, 0.42, -2.32, 2.08, 0.16, 0.07, '#354D59');
  draw.tile(0, 1.07, -2.345, 2.07, 0.22, 0.04, red);
  draw.tile(0, 0.62, -2.367, 0.028, 1.59, 0.032, '#828F94');
  for (const side of [-1, 1]) {
    const x = 1.05 * side;
    draw.tile(x, 1.05, -0.66, 0.023, 0.24, 3.2, red);
    draw.tile(x, 1.59, -0.67, 0.024, 0.48, 0.15, red);
    draw.tile(x, 1.755, -0.67, 0.028, 0.15, 0.5, red);
    draw.tile(side * 0.962, 1.25, 1.32, 0.025, 0.43, 0.92, '#456375');
    draw.tile(side * 0.67, 0.81, 2.326, 0.43, 0.18, 0.054, '#FFF8C9');
    draw.tile(side * 0.84, 0.82, -2.363, 0.23, 0.19, 0.045, red);
  }
  const body = draw.finish(scene, 'vehicle-' + id + '-body');
  body.unfreezeWorldMatrix();
  return body;
}
