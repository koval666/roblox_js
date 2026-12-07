import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import type { World } from './game';
import { agency, backPanel, desk, deskButton, fallenChair, panel, shelving, stool, stoolButton, storeroom, xray } from './hospital';
import { buildLabels } from './labelsView';
import { geometry } from './parkView';
import { localBox } from './structures';

export function buildXray(scene: Scene, world: World) {
  const draw = geometry();
  const bed = world.publicFurnished.find(group => group.building.id === 'town-hospital')!
    .rooms.find(room => room.id === xray.id)!.places[0].collider;
  const at = localBox(bed);
  // Кольцо над изголовьем. Центр кушетки остаётся свободным для позы лёжа.
  function ring(radius: number, thickness: number, z: number, color: string) {
    function point(angle: number) {
      const p = at(radius * Math.cos(angle), 1.22 + radius * Math.sin(angle), z, 0, 0, 0);
      return new Vector3(p.x, p.y, p.z);
    }
    for (let i = 0; i < 16; i++) {
      draw.beam(point(i * Math.PI / 8), point((i + 1) * Math.PI / 8), thickness, thickness, color, 8);
    }
  }
  ring(0.81, 0.52, -0.78, '#E1E7EF');
  ring(0.72, 0.09, -0.54, '#4096BA');
  draw.box(at(0, 0.03, -0.78, 1.65, 0.36, 0.6), '#889BAF');
  draw.box(panel, '#CDD6DA');
  const screen = localBox(panel);
  draw.box(screen(1.78, 0.97, 0, 2.1, 1.41, 0.085), '#ECFBFF');
  for (const x of [1.35, 2.19]) {
    for (const y of [1.05, 1.71]) {
      draw.box(screen(x, y, -0.05, 0.56, 0.56, 0.028), '#293343');
      for (let i = 0; i < 5; i++) {
        const width = y < 1.5 ? 0.09 : 0.38 - i * 0.045;
        draw.box(screen(x, y + 0.075 + i * 0.085, -0.07, width, 0.06, 0.018), '#B6CCD3');
      }
    }
  }
  draw.finish(scene, xray.id);
}

export function buildHospitalPassage(scene: Scene) {
  const draw = geometry();
  for (const room of [storeroom, agency]) {
    draw.box(room.floor, room === agency ? '#73BC54' : '#736F64');
    for (const part of room.shell) draw.box(part, room === agency ? '#151B1D' : '#565452');
  }
  draw.box(backPanel, '#B4B9BC');
  const rack = localBox(shelving);
  for (const z of [-2.17, 2.17]) draw.box(rack(0, 0, z, 0.6, 2.2, 0.08), '#888885');
  for (const [i, color] of ['#6C873E', '#533F32', '#293243'].entries()) {
    draw.box(rack(0, 0.24 + i * 0.64, 0, 0.64, 0.06, 4.3), '#ACADA6');
    for (const z of [-1.43, 0, 1.43]) draw.box(rack(0, 0.3 + i * 0.64, z, 0.53, 0.3, 1.28), color);
  }
  for (const prop of [desk, stool]) {
    const at = localBox(prop);
    const color = prop === desk ? '#674635' : '#21242E';
    draw.box(at(0, prop.height - 0.12, 0, prop.width, 0.12, prop.depth), color);
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      draw.box(at(side * (prop.width / 2 - 0.09), 0, end * (prop.depth / 2 - 0.09),
        0.09, prop.height - 0.12, 0.09), color);
    }
  }
  const chair = localBox(fallenChair);
  draw.box(chair(0, 0, 0, 0.79, 0.1, 0.9), '#382E2B');
  draw.box(chair(0, 0, -0.35, 0.8, 0.73, 0.12), '#453835');
  for (const x of [-0.33, 0.33]) draw.box(chair(x, 0.6, -0.68, 0.08, 0.08, 0.58), '#201B17');
  for (const z of [-2, 0, 2]) draw.box(agency.box(0, 0, z, 6.3, 0.012, 0.23), '#343B35');
  draw.finish(scene, storeroom.id);
  buildLabels(scene, agency.id, [{ ...agency.box(0, 1.4, 4.88, 3.4, 0.85, 0.01),
    label: 'AGENCY', background: '#151B1D', color: '#9FE88C' }]);
  const lights = geometry();
  for (const { x, y, z } of [deskButton, stoolButton]) {
    lights.cylinder(x, y - 0.06, z, 0.24, 0.24, 0.11, '#1456FF');
  }
  lights.finish(scene, 'agency-buttons', '#194AFF');
}
