import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { buildLabels } from './labelsView';
import { geometry } from './parkView';
import { carriageDoor, type createPlatform } from './platform';
import { localBox, type WallBox } from './structures';

type Platform = ReturnType<typeof createPlatform>;
type Geometry = ReturnType<typeof geometry>;
type Label = Parameters<typeof buildLabels>[2][number];

const ink = '#263745';
const grey = '#5E717C';
const silver = '#AFBEC2';
const enamel = '#DFE9EA';
const glass = '#345766';
const glowWhite = '#EEF8EB';
const gold = '#E3B44D';

function drawStation(draw: Geometry, light: Geometry, platform: Platform, labels: Label[]) {
  const { room, exit, color } = platform;
  const at = localBox(platform);
  draw.box(room.floor, '#38434A');
  draw.box(room.ceiling, '#9BABB1');
  draw.box(room.deck, '#ADB8B6');
  for (const wall of [...room.ends, room.back, room.trackWall, ...exit.wings, exit.lintel, ...exit.walls]) {
    draw.box(wall, enamel);
  }
  draw.box(exit.landing, '#929F9C');

  // Накладки на плиты оставляют ровный проход от выхода до вагона.
  for (let i = -6; i <= 6; i++) {
    for (let j = 0; j < 4; j++) {
      const tileColor = (i + j) % 3 ? '#C2CDCA' : '#B9C5C3';
      draw.box(at(i * 1.59, 0, -0.91 - j * 1.22, 1.57, 0.012, 1.20), tileColor);
    }
    const x = i * 1.59;
    draw.box(at(x, 0.01, -0.27, 1.57, 0.014, 0.24), gold);
    for (let stud = -2; stud <= 2; stud++) {
      draw.box(at(x + stud * 0.29, 0.024, -0.27, 0.095, 0.012, 0.08), '#F3D788');
    }
  }
  draw.box(at(0, 0.015, -0.065, 2.64, 0.01, 0.09), '#EFF3EB');

  for (const wing of exit.wings) {
    const panel = localBox(wing);
    // Плитка и непрерывная полоса цвета станции обращены к платформе.
    draw.box(panel(0, 0, 0.122, wing.width, 0.37, 0.028), grey);
    draw.box(panel(0, 2.15, 0.123, wing.width, 0.28, 0.028), color);
    for (const y of [0.93, 1.50, 2.64, 3.21, 3.78]) {
      draw.box(panel(0, y, 0.122, wing.width, 0.018, 0.019), silver);
    }
    for (let i = -4; i <= 4; i++) {
      draw.box(panel(i * 0.99, 0.37, 0.122, 0.015, 1.78, 0.019), silver);
      draw.box(panel(i * 0.99, 2.43, 0.122, 0.015, 1.91, 0.019), silver);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 1.59;
    draw.box(at(x, 0, -5.17, 0.12, 2.83, 0.22), ink);
    light.box(at(x, 0.72, -5.05, 0.045, 1.77, 0.035), glowWhite);
    draw.box(at(side * 1.51, 2.17, -7.76, 0.024, 0.26, 4.53), color);
    const point = (y: number, z: number) => new Vector3(platform.x + side * 1.46, platform.y + y, platform.z + z);
    draw.beam(point(1.08, -5.38), point(2.19, -8.20), 0.072, 0.072, silver, 8);
    draw.beam(point(2.19, -8.20), point(2.19, -9.78), 0.072, 0.072, silver, 8);
    for (const [y, z] of [[1.28, -5.92], [1.74, -7.06], [2.15, -8.1]]) {
      draw.beam(point(y - 0.28, z), point(y, z), 0.044, 0.044, ink, 8);
    }
  }
  for (const step of exit.steps) {
    draw.box(step, '#899B9D');
    const tread = localBox(step);
    light.box(tread(0, step.height - 0.02, step.depth / 2 + 0.009, step.width - 0.13, 0.027, 0.02), '#E2E8CC');
  }
  const addLabel = (box: WallBox, label: string, background: string) => {
    draw.box(box, background);
    labels.push({ ...box, label, background });
  };
  addLabel({ ...at(0, 2.96, -5.13, 2.66, 0.48, 0.12), yaw: Math.PI }, '↑ Выход', '#24604D');
  for (const side of [-1, 1]) {
    const x = side * 4.65;
    draw.box(at(x, 3.11, -5.15, 4.2, 0.06, 0.14), color);
    addLabel({ ...at(x, 3.17, -5.15, 4.2, 0.54, 0.14), yaw: Math.PI }, platform.name, ink);
  }
  addLabel(at(0, 3.55, -0.29, 4.75, 0.51, 0.19), platform.name, ink);
  draw.box(at(0, 3.48, -0.29, 4.75, 0.07, 0.19), color);

  for (const bench of room.benches) {
    const seat = localBox(bench);
    for (const x of [-1.4, 1.4]) {
      draw.box(seat(x, 0, 0, 0.11, 0.44, 0.51), grey);
      draw.box(seat(x, 0, -0.27, 0.11, bench.height, 0.09), grey);
    }
    for (const z of [-0.23, 0, 0.23]) draw.box(seat(0, 0.42, z, bench.width, 0.085, 0.196), '#B48662');
    for (const y of [0.69, 0.86]) draw.box(seat(0, y, -0.27, bench.width, 0.12, 0.085), '#B48662');
  }
  for (const guard of room.guards) {
    const rail = localBox(guard);
    draw.box(rail(0, 0, 0, guard.width, 0.17, guard.depth), ink);
    draw.box(rail(0, 0.17, 0, guard.width, 0.97, 0.065), '#547285');
    for (const x of [-0.98, 0, 0.98]) draw.box(rail(x, 0, 0, 0.10, guard.height, guard.depth), grey);
    draw.box(rail(0, 1.14, 0, guard.width, 0.12, guard.depth), gold);
  }
  for (const z of [-4.15, -1.62, 3.97]) {
    for (const x of [-7, -3.5, 0, 3.5, 7]) {
      draw.box(at(x, 4.23, z, 2.66, 0.13, 0.33), ink);
      light.box(at(x, 4.21, z, 2.48, 0.024, 0.23), glowWhite);
    }
  }
  // В пути меняется станция за закрытыми дверями, вагон относительно
  // рельсов неподвижен. Затемняем полотно, шпалы и рельсы в той же модели.
  const car = platform.car.floor;
  const span = car.width + 0.3;
  draw.box({ ...car, y: room.floor.y + room.floor.height, width: span, depth: car.depth + 0.3,
    height: 0.004 }, '#272F39');
  const end = (room.floor.width - 0.4 - span) / 2;
  for (const z of [1.23, 3.17]) {
    draw.box(at(0, -0.61, z, span, 0.13, 0.16), '#40505D');
    for (const side of [-1, 1]) draw.box(at(side * (span + end) / 2, -0.61, z, end, 0.13, 0.16), grey);
  }
  for (let x = -10; x <= 10; x += 0.74) {
    draw.box(at(x, -0.71, 2.20, 0.17, 0.10, 2.50), Math.abs(x) < span / 2 ? '#243039' : '#344348');
  }
}

function carriageWall(draw: Geometry, wall: WallBox, color: string, windows: number) {
  const panel = localBox(wall);
  draw.box(panel(0, 0, 0, wall.width, 0.25, wall.depth), grey);
  draw.box(panel(0, 0.25, 0, wall.width, 0.83, wall.depth), enamel);
  draw.box(panel(0, 0.70, 0, wall.width, 0.24, wall.depth + 0.012), color);
  draw.box(panel(0, 1.08, 0, wall.width, 1.33, wall.depth - 0.05), glass);
  draw.box(panel(0, 2.41, 0, wall.width, wall.height - 2.41, wall.depth), enamel);
  for (let j = 0; j <= windows; j++) {
    const x = (j / windows - 0.5) * (wall.width - 0.2);
    draw.box(panel(x, 1.08, 0, 0.20, 1.33, wall.depth), enamel);
  }
  for (const side of [-1, 1]) {
    const z = side * (wall.depth - 0.01) / 2;
    for (const y of [1.08, 2.32]) draw.box(panel(0, y, z, wall.width - 0.12, 0.09, 0.025), ink);
    for (let j = 0; j < windows; j++) {
      const x = ((j + 0.5) / windows - 0.5) * (wall.width - 0.2);
      const width = (wall.width - 0.2) / windows - 0.27;
      draw.box(panel(x, 2.21, side * (wall.depth - 0.042) / 2, width, 0.04, 0.008), '#6898A6');
    }
  }
}

function drawCarriage(draw: Geometry, light: Geometry, platform: Platform) {
  const { car, seats, color } = platform;
  const at = localBox(platform);
  draw.box(car.floor, '#667D83');
  draw.box(car.roof, '#BAC8CD');
  draw.box(car.threshold, silver);
  for (const end of car.ends) draw.box(end, enamel);
  for (const wing of car.front) carriageWall(draw, wing, color, 3);
  carriageWall(draw, car.back, color, 7);
  draw.box(car.lintel, enamel);
  const { z, width, height } = carriageDoor;
  draw.box(at(0, height - 0.025, z - 0.15, width + 0.35, 0.15, 0.17), ink);
  light.box(at(0, height + 0.035, z - 0.255, 1.79, 0.034, 0.026), '#BDE5DC');
  for (const side of [-1, 1]) {
    draw.box(at(side * (width / 2 + 0.045), 0, z - 0.15, 0.09, height, 0.16), ink);
    draw.box(at(side * (width / 2 + 0.12), 0.75, z + 0.13, 0.058, 1.44, 0.058), gold);
    draw.box(at(0, 3.38, car.roof.z - platform.z + side * 1.95, 15.87, 0.10, 0.32), grey);
    draw.box(at(0, 3.04, car.roof.z - platform.z + side * 0.91, 15.85, 0.12, 0.23), '#92A7AE');
    light.box(at(0, 3.02, car.roof.z - platform.z + side * 0.91, 15.56, 0.024, 0.15), glowWhite);
  }
  for (const seat of seats) {
    const chair = localBox(seat.collider);
    draw.box(chair(0, 0.08, 0, 1.06, 0.33, 0.73), grey);
    draw.box(chair(0, 0.39, 0, 1.27, 0.15, 0.86), ink);
    draw.box(chair(0, 0.49, 0.04, 1.17, seat.surfaceHeight - 0.49, 0.68), color);
    draw.box(chair(0, 0.52, -0.37, 1.27, seat.collider.height - 0.52, 0.16), ink);
    draw.box(chair(0, 0.58, -0.27, 1.15, 0.33, 0.11), color);
    for (const x of [-0.56, 0.56]) {
      draw.box(chair(x, 0.57, 0.13, 0.094, 0.21, 0.074), silver);
      draw.box(chair(x, 0.76, -0.065, 0.11, 0.069, 0.53), ink);
    }
  }
  for (const side of [-1, 1]) {
    const endX = side * 8.09;
    draw.box(at(endX, 0.82, 2.41, 0.27, 1.56, 2.59), ink);
    draw.box(at(endX, 1.30, 2.41, 0.29, 0.94, 2.33), glass);
    for (const endZ of [0.83, 3.97]) {
      light.box(at(endX, 0.54, endZ, 0.30, 0.19, 0.31), side > 0 ? '#FCECC5' : '#E98A7C');
    }
    for (const axle of [4.95, 6.16]) {
      const start = new Vector3(platform.x + side * axle, platform.y - 0.43, platform.z + 1.22);
      const end = start.add(new Vector3(0, 0, 1.96));
      draw.beam(start, end, 0.52, 0.52, ink, 10);
    }
  }
}

function buildSlidingDoors(scene: Scene, platform: Platform) {
  const { width, height, z, travel } = carriageDoor;
  const leafWidth = width / 2;
  const doors = [-1, 1].map(side => {
    const draw = geometry();
    draw.tile(0, 0.015, 0, leafWidth - 0.022, height - 0.07, 0.10, silver);
    draw.tile(0, 0.70, 0, leafWidth - 0.022, 0.24, 0.108, platform.color);
    draw.tile(0, 1.17, 0, leafWidth - 0.29, 1.11, 0.116, ink);
    draw.tile(0, 1.25, 0, leafWidth - 0.41, 0.95, 0.124, glass);
    draw.tile(0, 2.08, 0, leafWidth - 0.48, 0.048, 0.129, '#719BA4');
    draw.tile(side * (leafWidth - 0.08) / 2, 0.045, 0, 0.055, height - 0.13, 0.117, ink);
    const leaf = draw.finish(scene, `${platform.id}-door-${side < 0 ? 'left' : 'right'}`);
    leaf.unfreezeWorldMatrix();
    leaf.position.set(platform.x + side * (leafWidth / 2 + travel), platform.y, platform.z + z - 0.15);
    return { leaf, side };
  });
  let previous = 0;
  return (closed: number) => {
    if (closed === previous) return;
    previous = closed;
    for (const { leaf, side } of doors) {
      leaf.position.x = platform.x + side * (leafWidth / 2 + travel * (1 - closed));
    }
  };
}

export function buildPlatforms(scene: Scene, platforms: readonly Platform[]) {
  const labels: Label[] = [];
  const doors = platforms.map(platform => {
    const draw = geometry();
    const light = geometry();
    drawStation(draw, light, platform, labels);
    drawCarriage(draw, light, platform);
    draw.finish(scene, `${platform.id}-platform`);
    light.finish(scene, `${platform.id}-fixtures`, '#2E393B');
    return { id: platform.id, sync: buildSlidingDoors(scene, platform) };
  });
  buildLabels(scene, 'metro-platform-labels', labels);
  return (stationId: string | undefined, closed: number) => {
    for (const door of doors) door.sync(door.id === stationId ? closed : 0);
  };
}
