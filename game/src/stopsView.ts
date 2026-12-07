import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { buildLabels } from './labelsView';
import { geometry } from './parkView';
import { ambulancePad, ambulanceSign, busStops, parkedAmbulance, parkingSign, plazaParking } from './stops';
import { localBox } from './structures';

type Geometry = ReturnType<typeof geometry>;

const metal = '#354D59';
const blue = '#325E83';
const glass = '#8FBEC5';
const cream = '#F3EEDB';
const red = '#B24751';

function shelterDetails(scene: Scene, { shelter, bench, screen, busPlate, stopMap }: (typeof busStops)[number]) {
  const { id, width, height, depth } = shelter;
  const draw = geometry();
  const at = localBox(shelter);
  draw.box(at(0, height - 0.21, -depth / 2, width, 0.18, 0.065), blue);
  draw.box(at(0, height - 0.30, -depth / 2 + 0.17, width - 0.38, 0.036, 0.12), cream);
  draw.box(at(0, 0.037, -0.07, width + 0.18, 0.013, depth + 0.42), '#B9C6C4');
  draw.box(at(0, 0.052, -depth / 2 - 0.19, width + 0.08, 0.009, 0.22), '#E4C073');
  for (let i = 0; i < 12; i++) {
    draw.box(at((i - 5.5) * width / 12, 0.062, -depth / 2 - 0.19, 0.1, 0.012, 0.09), '#EDD399');
  }

  const panel = localBox(screen);
  draw.box(screen, glass);
  for (const edge of [-1, 1]) {
    draw.box(panel(edge * (screen.width - 0.06) / 2, 0, 0, 0.06, screen.height, 0.08), metal);
  }
  for (const y of [0, 0.62, screen.height - 0.06]) draw.box(panel(0, y, 0, screen.width, 0.06, 0.08), metal);

  const { collider, surfaceHeight } = bench;
  const chair = localBox(collider);
  for (const side of [-1, 1]) {
    const x = side * (collider.width / 2 - 0.08);
    draw.box(chair(x, 0, 0, 0.08, surfaceHeight, 0.52), metal);
    draw.box(chair(x, 0, -0.24, 0.08, 1.03, 0.08), metal);
  }
  for (const z of [-0.19, 0, 0.19]) {
    draw.box(chair(0, surfaceHeight - 0.055, z, collider.width, 0.055, 0.164), '#AA7752');
  }
  for (const y of [0.71, 0.89]) draw.box(chair(0, y, -0.246, collider.width, 0.13, 0.085), '#AA7752');

  draw.box(busPlate, blue);
  draw.box(stopMap, metal);
  const map = localBox(stopMap);
  draw.box(map(0, 0.025, -0.039, 0.38, 0.43, 0.014), cream);
  draw.box(map(-0.09, 0.085, -0.05, 0.025, 0.285, 0.009), blue);
  for (const y of [0.112, 0.19, 0.268, 0.346]) {
    draw.box(map(-0.09, y, -0.058, 0.061, 0.03, 0.009), blue);
    draw.box(map(0.053, y + 0.008, -0.05, 0.15, 0.014, 0.009), '#6E7D83');
  }
  draw.finish(scene, `${id}-details`);
}

function parkingDetails(draw: Geometry) {
  const at = localBox(plazaParking);
  const paint = (x: number, z: number, width: number, depth: number, color: string) =>
    draw.box(at(x, 0.021, z, width, 0.009, depth), color);
  paint(0, -8.65, plazaParking.width - 0.37, 1.45, '#8196A2');
  for (let x = -20; x < plazaParking.width / 2 - 1; x += 2.5) paint(x, -7.93, 1.18, 0.095, cream);
  for (let x = -19.1; x <= -17.1; x += 0.4) paint(x, -8.68, 0.17, 1.27, cream);
  for (const x of [-14, 0, 14]) paint(x, -2.7, 2.6, 0.105, '#E3CC80');
  draw.box(parkingSign.post, metal);
  draw.box(parkingSign.label, parkingSign.label.background);
}

function ambulanceDetails(draw: Geometry) {
  const pad = localBox(ambulancePad);
  const line = (x: number, z: number, width: number, depth: number, color: string) =>
    draw.box(pad(x, 0.025, z, width, 0.008, depth), color);
  line(2.4, -0.35, 0.16, 0.94, '#F9D784');
  line(2.4, -0.35, 0.94, 0.16, '#F9D784');
  for (const x of [0.53, 4.25]) line(x, -0.52, 0.11, 5.9, '#F9D784');
  draw.box(ambulanceSign.post, metal);
  draw.box(ambulanceSign.label, ambulanceSign.label.background);

  const van = localBox(parkedAmbulance);
  draw.box(van(0, 0.38, 0, 2.02, 0.55, 4.63), cream);
  draw.box(van(0, 0.47, -0.71, 2.1, 1.9, 3.26), cream);
  draw.box(van(0, 2.37, -0.72, 2, 0.09, 3.12), '#E2E5DF');
  draw.box(van(0, 0.68, 1.37, 1.92, 1.07, 1.72), cream);
  draw.box(van(0, 1.01, 2, 1.95, 0.19, 0.68), cream);
  draw.box(van(0, 1.24, 1.98, 1.70, 0.39, 0.075), '#456375');
  draw.box(van(0, 1.70, 1.16, 1.91, 0.16, 1.65), cream);
  draw.box(van(0, 2.45, 0.68, 1.42, 0.12, 0.23), blue);
  draw.box(van(0, 0.42, 2.33, 1.98, 0.16, 0.075), metal);
  draw.box(van(0, 0.42, -2.32, 2.08, 0.16, 0.07), metal);
  draw.box(van(0, 1.07, -2.345, 2.07, 0.22, 0.04), red);
  draw.box(van(0, 0.62, -2.367, 0.028, 1.59, 0.032), '#828F94');
  for (const side of [-1, 1]) {
    const x = 1.05 * side;
    draw.box(van(x, 1.05, -0.66, 0.023, 0.24, 3.2), red);
    draw.box(van(x, 1.59, -0.67, 0.024, 0.48, 0.15), red);
    draw.box(van(x, 1.755, -0.67, 0.028, 0.15, 0.5), red);
    draw.box(van(side * 0.962, 1.25, 1.32, 0.025, 0.43, 0.92), '#456375');
    draw.box(van(side * 0.67, 0.81, 2.326, 0.43, 0.18, 0.054), '#FFF8C9');
    draw.box(van(side * 0.84, 0.82, -2.363, 0.23, 0.19, 0.045), red);
    for (const z of [-1.48, 1.61]) {
      const point = (u: number, y: number) => {
        const pose = van(u * side, y, z, 0, 0, 0);
        return new Vector3(pose.x, pose.y, pose.z);
      };
      draw.beam(point(0.78, 0.34), point(1.05, 0.34), 0.68, 0.68, '#252D33', 16);
      draw.beam(point(1.05, 0.34), point(1.059, 0.34), 0.34, 0.34, '#9BA4AA', 12);
    }
  }
}

export function buildStops(scene: Scene) {
  for (const stop of busStops) shelterDetails(scene, stop);
  const parking = geometry();
  parkingDetails(parking);
  parking.finish(scene, 'town-plaza-parking-details');
  const ambulance = geometry();
  ambulanceDetails(ambulance);
  ambulance.finish(scene, 'town-hospital-ambulance-details');
  buildLabels(scene, 'roadside-detail-labels', [ambulanceSign.label, parkingSign.label,
    ...busStops.map(({ busPlate }) => ({ ...busPlate, background: blue, doubleSided: true }))]);
}
