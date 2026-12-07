import type { RestPlace } from './rest';
import { localBox, type WallBox } from './structures';

export const carriageDoor = {
  z: 0.27,
  width: 2.64,
  height: 2.68,
  travel: 1.32,
};

export function createPlatform(id: string, name: string, color: string, x: number, z: number) {
  const pose = { x, y: -12, z, yaw: 0 };
  const box = localBox(pose);
  const width = 21.6;
  const height = 4.36;
  const depth = 17.8;
  const centerZ = -1.4;
  const wall = 0.24;
  const opening = 3.2;

  const room = {
    floor: box(0, -0.86, centerZ, width, 0.15, depth),
    ceiling: box(0, height, centerZ, width, 0.18, depth),
    ends: [-1, 1].map(side => box(side * (width - wall) / 2, -0.71, centerZ, wall, height + 0.71, depth)),
    back: box(0, 0, -10.18, width, height, wall),
    trackWall: box(0, -0.71, 7.38, width, height + 0.71, wall),
    deck: box(0, -0.27, -5.13, width - 2 * wall, 0.27, 10.06),
    guards: [-1, 1].map(side => box(side * 9.45, 0, 0.04, 2.22, 1.26, 0.22)),
    benches: [-1, 1].map(side => box(side * 6.7, 0, -4.78, 3.22, 0.98, 0.76)),
  };

  const exit = {
    wings: [-1, 1].map(side => box(side * (width + opening) / 4, 0, -5.32,
      (width - opening) / 2, height, wall)),
    lintel: box(0, 2.83, -5.32, opening, height - 2.83, wall),
    walls: [-1, 1].map(side => box(side * 1.6, 0, -7.75, 0.18, height, 4.66)),
    steps: Array.from({ length: 7 }, (_, i): WallBox =>
      ({ ...box(0, 0, -5.48 - (i + 0.5) * 0.4, 2.86, (i + 1) * 0.17, 0.4), surface: 'flat' })),
    landing: { ...box(0, 0, -9.17, 2.86, 1.19, 1.78), surface: 'flat' as const },
  };

  const halfLength = 8.22;
  const backZ = 4.52;
  const carHeight = 3.16;
  const carWall = 0.16;
  const frontWidth = halfLength - carriageDoor.width / 2;
  const carDepth = backZ - carriageDoor.z;
  const carCenter = (backZ + carriageDoor.z) / 2;
  const car = {
    floor: box(0, -0.26, carCenter, 2 * halfLength, 0.26, carDepth + carWall),
    roof: box(0, carHeight, carCenter, 2 * halfLength + 0.06, 0.22, carDepth + carWall + 0.06),
    front: [-1, 1].map(side => box(side * (halfLength - frontWidth / 2), 0, carriageDoor.z,
      frontWidth, carHeight, carWall)),
    back: box(0, 0, backZ, 2 * halfLength, carHeight, carWall),
    ends: [-1, 1].map(side => box(side * (halfLength - carWall / 2), 0, carCenter,
      carWall, carHeight, carDepth - carWall)),
    lintel: box(0, carriageDoor.height, carriageDoor.z, carriageDoor.width,
      carHeight - carriageDoor.height, carWall),
    threshold: box(0, -0.1, 0.09, carriageDoor.width, 0.1, 0.4),
  };
  const seats: RestPlace[] = [0, -2.7, 2.7, -5.4, 5.4].map((seatX, i) => {
    const collider = { ...box(seatX, 0, 3.73, 1.34, 0.98, 0.94), yaw: Math.PI };
    const surfaceHeight = 0.56;
    return {
      id: `${id}-seat-${i + 1}`,
      kind: 'chair',
      x: collider.x, y: collider.y + surfaceHeight + 0.2, z: collider.z,
      yaw: collider.yaw, collider, surfaceHeight,
    };
  });
  const surfaces = [room.deck, car.floor, car.threshold, ...exit.steps, exit.landing];
  const walls = [room.floor, room.ceiling, room.back, room.trackWall, ...room.ends, ...room.guards,
    ...room.benches, ...exit.wings, exit.lintel, ...exit.walls, car.roof, ...car.front, car.back,
    ...car.ends, car.lintel, ...surfaces, ...seats.map(seat => seat.collider)];
  return { ...pose, id, name, color, room, car, exit, walls, surfaces, seats };
}
