import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { buildLabels } from './labelsView';
import {
  airportApron, airportFront, airportSeat, apronLights, apronSign, beachPath, beachSeats, beachSign,
  courts, courtSeats, courtsSign, hay, outdoorSigns, paddock, paddockFence, paddockSign, paddockTrough,
  isletPier, parasols, pier, pierBollards, pierRails, pierSeat, pierSign, terminalSign,
} from './outdoors';
import { geometry } from './parkView';
import type { RestPlace } from './rest';
import { localBox } from './structures';

type Geometry = ReturnType<typeof geometry>;
type Point = { x: number; z: number };

const iron = '#394F53';
const cedar = '#976747';
const paleWood = '#BD8B62';
const cream = '#F0E5CE';
const turquoise = '#43858A';

function pathTile(draw: Geometry, a: Point, b: Point, width: number, y: number, color: string) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  draw.tile((a.x + b.x) / 2, y, (a.z + b.z) / 2, width, 0.012,
    Math.hypot(dx, dz) + 0.12, color, Math.atan2(dx, dz));
}

function signs(draw: Geometry, ...signs: (typeof outdoorSigns)[number][]) {
  for (const { label, posts } of signs) {
    for (const post of posts) draw.box(post, iron);
    draw.box(label, label.background);
  }
}

function benches(draw: Geometry, seats: readonly RestPlace[], frame: string, timber: string) {
  for (const { collider, surfaceHeight } of seats) {
    const at = localBox(collider);
    for (const side of [-1, 1]) {
      const x = side * (collider.width / 2 - 0.15);
      draw.box(at(x, 0, 0.05, 0.13, surfaceHeight - 0.07, 0.49), frame);
      draw.box(at(x, 0, -0.28, 0.13, collider.height, 0.13), frame);
      draw.box(at(x, surfaceHeight, 0.01, 0.14, 0.15, 0.48), frame);
    }
    for (const z of [-0.21, -0.054, 0.102, 0.258]) {
      draw.box(at(0, surfaceHeight - 0.072, z, collider.width - 0.08, 0.072, 0.138), timber);
    }
    for (const y of [0.71, 0.864]) {
      draw.box(at(0, y, -0.27, collider.width - 0.08, 0.135, 0.092), timber);
    }
  }
}

function beachside(draw: Geometry) {
  for (let i = 1; i < beachPath.length; i++) pathTile(draw, beachPath[i - 1], beachPath[i], 2.85, 0.039, '#C2AD88');
  const end = beachPath[beachPath.length - 1];
  for (let row = 0; row < 21; row++) {
    const shift = (row % 4 - 1.5) * 0.03;
    draw.tile(end.x + shift, 0.014, end.z - 0.42 + row * 0.35, 2.72, 0.034, 0.313,
      ['#B28762', '#BD926B', '#C79E73'][row % 3]);
  }
  parasols.forEach(({ x, z, width, height }, i) => {
    const accent = i ? '#D77C56' : '#499CA0';
    draw.cylinder(x, 0, z, width, width * 0.82, 0.13, '#A69579');
    draw.cylinder(x, 0.12, z, 0.095, 0.071, height - 0.12, cedar, 8);
    draw.cylinder(x, 2.53, z, 4.9, 0.57, 0.61, accent, 12);
    draw.cylinder(x, 2.49, z, 5, 4.9, 0.06, cream, 12);
    draw.cylinder(x, 3.14, z, 0.17, 0.07, 0.16, cedar, 8);
    for (let l = 0; l < 6; l++) {
      const angle = l * Math.PI / 3;
      draw.beam(new Vector3(x, 3.19, z), new Vector3(x + Math.sin(angle) * 2.5, 2.55,
        z + Math.cos(angle) * 2.5), 0.045, 0.045, cream);
    }
  });
  benches(draw, beachSeats, turquoise, '#D7AE7F');
  signs(draw, beachSign);
}

function dock(draw: Geometry) {
  const plank = localBox(pier);
  for (const deck of [pier, isletPier]) {
    const at = localBox(deck);
    const count = Math.round(deck.depth / 0.66);
    const spacing = deck.depth / count;
    for (let row = 0; row < count; row++) {
      const z = -deck.depth / 2 + (row + 0.5) * spacing;
      draw.box(at(0, deck.height, z, deck.width - 0.04, 0.015, spacing - 0.035),
        [paleWood, '#A87B56', '#B6855D', '#C29870'][row % 4]);
    }
  }
  for (const side of [-1, 1]) {
    for (const offset of [-8.5, -4.5, -0.5, 3.5]) {
      const x = isletPier.x + side * (isletPier.width / 2 - 0.14);
      draw.cylinder(x, -0.4, isletPier.z + offset, 0.28, 0.28, 1, cedar, 8);
      draw.cylinder(x, 0.6, isletPier.z + offset, 0.3, 0.3, 0.07, cream, 8);
    }
  }
  for (const rail of pierRails) {
    const at = localBox(rail);
    for (const y of [0.42, 0.86]) draw.box(at(0, y, 0, 0.14, 0.1, rail.depth), cedar);
    for (const z of [-3.45, -1.75, 0, 1.75, 3.45]) {
      draw.box(at(0, 0, z, rail.width, rail.height, 0.18), cedar);
      draw.box(at(0, rail.height, z, rail.width + 0.02, 0.035, 0.2), paleWood);
    }
  }
  for (const { x, y, z, width, height } of pierBollards) {
    draw.cylinder(x, y, z, width, width, height, iron, 8);
    draw.cylinder(x, y + height - 0.07, z, width * 1.07, width * 1.1, 0.07, cream, 8);
  }
  for (const side of [-1, 1]) {
    for (const z of [1, 5.4, 9.8]) draw.box(plank(side * 2.66, -0.52, z, 0.33, 0.66, 0.33), cedar);
  }
  const safetyRail = pierRails[0];
  const ring = (angle: number) => new Vector3(safetyRail.x + 0.16,
    safetyRail.y + 0.61 + Math.sin(angle) * 0.28, safetyRail.z + Math.cos(angle) * 0.28);
  for (let i = 0; i < 16; i++) draw.beam(ring(i * Math.PI / 8), ring((i + 1) * Math.PI / 8),
    0.102, 0.102, i % 4 < 2 ? cream : '#DE6748');
  benches(draw, [pierSeat], iron, paleWood);
  signs(draw, pierSign);
}

function horseYard(draw: Geometry) {
  const at = localBox(paddock);
  for (let i = 0; i < 35; i++) {
    const x = ((i * 2.618) % 20) - 10;
    const z = ((i * 5.136) % 20) - 10;
    draw.box(at(x, paddock.height + 0.006, z, 0.32 + (i % 5) * 0.09, 0.006, 0.14),
      i % 3 ? '#AD965F' : '#CAB27A');
  }
  for (const rail of paddockFence) {
    const at = localBox(rail);
    const alongX = rail.width > rail.depth;
    const length = Math.max(rail.width, rail.depth);
    const count = Math.ceil(length / 2.4);
    for (const y of [0.37, 0.72, 1.08]) draw.box(at(0, y, 0, rail.width, 0.13, rail.depth), '#A37553');
    for (let i = 0; i <= count; i++) {
      const offset = (i / count - 0.5) * (length - 0.18);
      draw.box(at(alongX ? offset : 0, 0, alongX ? 0 : offset, 0.19, rail.height, 0.19), cedar);
    }
  }
  const trough = localBox(paddockTrough);
  const { width, depth, height } = paddockTrough;
  draw.box(trough(0, 0.17, 0, width, 0.6, depth), '#667D79');
  for (const x of [-1.4, 1.4]) draw.box(trough(x, 0, 0, 0.24, 0.2, 0.76), iron);
  draw.box(trough(0, height - 0.04, 0, width - 0.2, 0.016, depth - 0.2), '#78B7BE');
  for (const side of [-1, 1]) {
    draw.box(trough(0, height - 0.1, side * (depth - 0.11) / 2, width, 0.1, 0.11), '#889990');
    draw.box(trough(side * (width - 0.11) / 2, height - 0.1, 0, 0.11, 0.1, depth - 0.22), '#889990');
  }
  for (const bale of hay) {
    draw.box(bale, '#C8A453');
    const at = localBox(bale);
    for (const x of [-0.55, 0.55]) draw.box(at(x, 0, 0, 0.045, bale.height + 0.012, bale.depth + 0.012), '#927245');
  }
  signs(draw, paddockSign);
}

function courtMarkings(draw: Geometry) {
  courts.forEach((court, index) => {
    const at = localBox(court);
    const tones = ['#769F9D', '#8FA3B2', '#A4A988', '#9A9FAE'];
    const { width, depth, height } = court;
    for (const side of [-1, 1]) {
      draw.box(at(side * (width - 0.86) / 2, height, 0, 0.64, 0.012, depth - 0.22), tones[index]);
      draw.box(at(0, height, side * (depth - 0.86) / 2, width - 1.5, 0.012, 0.64), tones[index]);
      for (const end of [-1, 1]) {
        draw.box(at(side * 3.65, height + 0.012, end * 6.05, 2.2, 0.009, 0.11), cream);
        draw.box(at(side * 4.69, height + 0.012, end * 5.25, 0.11, 0.009, 1.6), cream);
      }
    }
  });
  benches(draw, courtSeats, iron, paleWood);
  signs(draw, courtsSign);
}

function airportExterior(draw: Geometry) {
  const entry = localBox(airportFront);
  const at = localBox(airportApron);
  const stripe = '#E8CB71';
  const apronLine = (x: number, z: number, width: number, depth: number, color = stripe) =>
    draw.box(at(x, airportApron.height + 0.016, z, width, 0.012, depth), color);
  draw.box(entry(0, 0.022, 2.3, airportFront.width - 0.2, 0.015, 0.72), '#97A9AD');
  // Оставляем переходы между кузовами даже при занятых соседних местах.
  for (const x of [-5.1, 5.1]) {
    for (let row = 0; row < 7; row++) {
      draw.box(entry(x, 0.025, -1.95 + row * 0.69, 1.6, 0.012, 0.32), cream);
    }
  }
  apronLine(-16.8, 0, 0.14, airportApron.depth - 3.2);
  for (const side of [-1, 1]) apronLine(0, side * (airportApron.depth / 2 - 1.6), 33.6, 0.14);
  for (let i = 0; i < 6; i++) apronLine(6 + i * 1.91, -15.2, 1.04, 0.18);
  for (let i = 0; i < 7; i++) {
    apronLine(7.65 + i * 1.73, 10.7, 0.8, 0.092, cream);
    apronLine(7.65 + i * 1.73, 13.25, 0.8, 0.092, cream);
  }
  pathTile(draw, { x: -36, z: -105.3 }, { x: -35.5, z: -108.5 }, 1.85, 0.052, '#A7AB9B');
  for (const { x, y, z, width, height } of apronLights) {
    draw.cylinder(x, y, z, width, width, height - 0.08, iron, 8);
    draw.cylinder(x, height - 0.08, z, width * 0.76, width * 0.76, 0.08, '#95D3E7', 8);
  }
  benches(draw, [airportSeat], '#586B77', '#A7B5B7');
  signs(draw, apronSign, terminalSign);
}

export function buildOutdoors(scene: Scene): void {
  for (const [name, build] of [
    ['beach-details', beachside], ['pier-details', dock], ['paddock-details', horseYard],
    ['rise-courts-details', courtMarkings], ['airport-exterior', airportExterior],
  ] as const) {
    const draw = geometry();
    build(draw);
    draw.finish(scene, name);
  }
  buildLabels(scene, 'outdoor-place-labels', outdoorSigns.map(({ label }) => label));
}
