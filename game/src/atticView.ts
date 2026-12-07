import type { Scene } from '@babylonjs/core/scene';
import { attic, atticCrates, atticDresser, atticDuct, atticFloors, atticTimber, atticVent, cellVent,
  lowerBunk, upperBunk } from './attic';
import { buildLabels } from './labelsView';
import { geometry } from './parkView';
import { localBox, type WallBox } from './structures';

const steel = '#35454E';
const edge = '#E0B46C';
const opening = '#283039';

function vent(draw: ReturnType<typeof geometry>, bounds: WallBox) {
  draw.box(bounds, steel);
  const at = localBox(bounds);
  const { width, height, depth } = bounds;
  draw.box(at(0, 0.08, -depth / 2, width - 0.14, height - 0.16, 0.026), opening);
  for (const level of [0.23, 0.39, 0.55, 0.71, 0.87]) {
    draw.box(at(0, height * level, -depth / 2 - 0.02, width - 0.23, 0.039, 0.036), '#778591');
  }
  draw.box(at(0, 0.015, -depth / 2 - 0.021, width - 0.12, 0.06, 0.047), edge);
}

export function buildPoliceCell(scene: Scene) {
  const draw = geometry();
  for (const [bunk, color] of [[lowerBunk, '#718794'], [upperBunk, '#94AFBA']] as const) {
    const at = localBox(bunk);
    draw.box(at(0, 0, 0, bunk.width, 0.085, bunk.depth), steel);
    draw.box(at(0, 0.085, 0, bunk.width - 0.1, 0.095, bunk.depth - 0.08), color);
    draw.box(at(0, 0.18, 0.76, 0.87, 0.055, 0.38), '#E7E3DA');
    draw.box(at(0, 0.18, -0.33, bunk.width - 0.1, 0.03, 1.44), color);
  }
  const at = localBox({ ...upperBunk, y: lowerBunk.y - 0.26 });
  for (const z of [-1.08, 1.08]) {
    for (const x of [-0.72, 0.72]) draw.box(at(x, 0, z, 0.08, 1.28, 0.08), steel);
  }
  for (const z of [-0.53, 0.06]) draw.box(at(-0.8, 0, z, 0.07, 1.29, 0.07), steel);
  for (const y of [0.24, 0.49, 0.74, 0.99]) draw.box(at(-0.81, y, -0.235, 0.085, 0.056, 0.59), '#697984');
  vent(draw, cellVent);
  draw.finish(scene, 'town-police-cell-2-bunks');
}

export function buildPoliceAttic(scene: Scene) {
  const draw = geometry();
  const light = geometry();
  const at = localBox({ ...atticFloors[0], y: attic.y });

  draw.box(atticFloors[0], '#97836D');
  draw.box(atticFloors[1], '#64727C');
  for (const piece of atticTimber) draw.box(piece, '#9B846C');
  for (const piece of atticDuct) draw.box(piece, '#576671');
  for (const x of [-3.11, -2.23, -1.35, -0.47, 0.41, 1.29, 2.17, 3.05]) {
    draw.box(at(x, 0.004, 0, 0.016, 0.008, 6.03), '#766451');
  }
  for (const z of [-2.72, -0.85, 1.02, 2.89]) draw.box(at(0, 3.11, z, 8.23, 0.28, 0.17), '#695642');
  for (const z of [-5.78, -4.68, -3.58]) {
    for (const side of [-1, 1]) draw.box(at(side * 1.02, 0, z, 0.075, 2.6, 0.095), '#75828A');
    draw.box(at(0, 2.51, z, 2.1, 0.1, 0.095), '#75828A');
  }

  const ductSign = at(0, 2.75, -3.02, 1.78, 0.32, 0.22);
  draw.box(ductSign, '#615242');
  const returnVent = { ...atticVent, yaw: atticVent.yaw + Math.PI };
  vent(draw, returnVent);
  light.box(at(0, 2.62, -4.18, 0.53, 0.09, 0.2), '#E4E2CC');
  light.box(at(0.15, 3.24, 0.34, 0.36, 0.12, 0.87), '#F3DDAD');

  for (const crate of atticCrates) {
    draw.box(crate, '#8A694A');
    const pack = localBox(crate);
    for (const z of [-0.37, 0.37]) {
      draw.box(pack(0, 0, z * crate.depth, crate.width + 0.02, crate.height + 0.009, 0.08), '#AE8D66');
    }
  }
  const dresser = localBox(atticDresser);
  draw.box(atticDresser, '#684936');
  draw.box(dresser(0, 0.93, 0, 1.66, 0.075, 0.7), '#89654C');
  for (const y of [0.19, 0.43, 0.67]) {
    draw.box(dresser(0, y, -0.336, 1.4, 0.211, 0.041), '#926B51');
    for (const x of [-0.46, 0.46]) draw.box(dresser(x, y + 0.075, -0.367, 0.15, 0.045, 0.055), '#D5AD67');
  }
  draw.box(dresser(0.33, 0.018, 0.59, 0.28, 0.027, 0.18), '#4C9FF5');
  draw.box(dresser(0.4, 0.045, 0.59, 0.046, 0.004, 0.127), '#C6E6FF');
  draw.finish(scene, attic.id);
  light.finish(scene, `${attic.id}-lights`, '#C4AF89');
  buildLabels(scene, `${attic.id}-labels`, [{ ...ductSign, label: 'Чердак', background: '#615242' }]);
}
