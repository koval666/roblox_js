import type { Scene } from '@babylonjs/core/scene';
import { pilotOffset, skid, type Helicopter } from './helicopters';
import { geometry } from './parkView';
import { roofAccess } from './roofs';
import { localBox, type WallBox } from './structures';
import { buildTransportShadow } from './transportShadow';

const steel = '#364350';

export function buildRoofs(scene: Scene) {
  const mesh = geometry();
  for (const { ladder, top, pad } of roofAccess) {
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
  }
  mesh.finish(scene, 'rooftops');
}

export function buildHelicopters(scene: Scene, helicopters: readonly Helicopter[], walls: readonly WallBox[] = []) {
  const models = helicopters.map(h => {
    const body = geometry();
    const paint = h.color;
    for (const side of [-1, 1]) {
      body.tile(side * skid.offset, 0, 0, skid.width, 0.13, skid.length, steel);
      for (const z of [-1, 1]) body.tile(side * skid.offset, 0.13, z, skid.width, 0.28, skid.width, steel);
      for (const z of [-1.88, 1.88]) body.tile(side * 0.95, 0.59, z, 0.12, 1.78, 0.14, paint);
      body.tile(side * 0.95, 2.37, 0, 0.12, 0.11, 3.9, paint);
      body.tile(side * 0.44, 1.29, -4.29, 0.13, 0.98, 0.47, paint);
    }
    body.tile(0, 0.41, 0, 2.02, 0.18, 3.9, paint);
    body.tile(0, 0.59, -1.05, 2.02, 0.87, 1.8, paint);
    body.tile(0, 2.37, 0, 1.78, 0.11, 0.48, paint);
    body.tile(0, 0.59, pilotOffset - 0.13, 0.86, 0.35, 0.46, steel);
    body.tile(0, 0.94, pilotOffset - 0.3, 0.86, 0.36, 0.12, steel);
    body.tile(0, 0.59, 1.99, 1.88, 0.56, 0.9, paint);
    body.tile(0, 1.03, -3.13, 0.53, 0.43, 2.36, paint);
    body.tile(0, 1.22, -4.29, 1.05, 0.13, 0.48, steel);
    body.tile(0, 2.48, 0, 0.17, 0.45, 0.17, steel);
    const root = body.finish(scene, h.id);
    root.unfreezeWorldMatrix();
    // Одна прозрачная оболочка, включая верхнее окно для камеры над хвостом.
    const glass = geometry();
    glass.tile(0, 0.59, 0, 1.92, 1.78, 3.8, '#72B9D1');
    const canopy = glass.finish(scene, h.id + '-glass');
    canopy.material!.alpha = 0.22;
    canopy.unfreezeWorldMatrix();
    canopy.parent = root;
    const blades = geometry();
    for (const yaw of [0, Math.PI / 2]) blades.tile(0, 2.93, 0, 8.45, 0.08, 0.2, steel, yaw);
    const rotor = blades.finish(scene, h.id + '-rotor');
    rotor.unfreezeWorldMatrix();
    rotor.parent = root;
    const shadow = buildTransportShadow(scene, h.id, h.collider, walls.filter(wall => wall !== h.collider));
    return () => {
      shadow(h);
      root.position.set(h.x, h.y, h.z);
      root.rotation.y = h.yaw;
      rotor.rotation.y = h.rotorAngle + 0.32;
    };
  });
  return () => { for (const sync of models) sync(); };
}
