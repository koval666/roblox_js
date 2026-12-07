import { playerHeight, playerRadius, segmentFraction } from './collision';
import type { InteractionTarget } from './interaction';
import type { House, Pose } from './map';
import { houseFloor, type WallBox } from './structures';

export interface RestPlace extends InteractionTarget {
  readonly kind: 'chair' | 'bed';
  readonly yaw: number;
  readonly collider: WallBox;
  readonly surfaceHeight: number;
}

function offset({ x, z, yaw }: Pose, right: number, forward: number) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return { x: x + right * cos + forward * sin, z: z - right * sin + forward * cos };
}

export function createRestPlaces(house: House): RestPlace[] {
  const floor = houseFloor(house);
  const y = floor.y + floor.height;
  const { width, depth, wallThickness } = house;

  function place(kind: RestPlace['kind'], x: number, z: number,
    [width, height, depth]: [number, number, number], surfaceHeight: number): RestPlace {
    const position = offset(house, x, z);
    const yaw = house.yaw + Math.PI;
    const collider = { ...position, y, yaw, width, height, depth };
    return { ...position, id: `${house.id}-${kind}`, kind, y: y + surfaceHeight + 0.2, yaw, collider, surfaceHeight };
  }

  return [
    place('chair', width / 2 - wallThickness - 1.5, depth / 2 - wallThickness - 0.62, [1.24, 1.46, 1.04], 0.61),
    place('bed', -width / 2 + wallThickness + 0.9, depth / 2 - wallThickness - 2.05, [1.52, 1.08, 2.62], 0.58),
  ];
}

export function startRest(player: Pose, place: RestPlace): void {
  const { x, y, z, yaw } = place.collider;
  Object.assign(player, { x, y, z, yaw });
}

export function endRest(player: Pose, place: RestPlace, walls: readonly WallBox[]): boolean {
  const { collider } = place;
  const obstacles = walls.filter(wall => wall !== collider);
  const side = collider.width / 2 + playerRadius + 0.08;
  const front = collider.depth / 2 + playerRadius + 0.08;
  const exits = place.kind === 'chair' ? [[0, front], [side, 0], [-side, 0]] : [[-side, 0], [0, front], [side, 0]];
  // Два перекрывающихся прохода с запасом охватывают всю высоту стоящего игрока.
  const heights = [collider.y + playerRadius + 0.02, collider.y + playerHeight - playerRadius];

  for (const [right, forward] of exits) {
    const position = offset(collider, right, forward);
    if (!heights.every(y => segmentFraction({ ...collider, y }, { ...position, y }, obstacles, playerRadius) === 1)) continue;
    Object.assign(player, position, {
      y: collider.y,
      yaw: place.yaw + Math.atan2(right, forward),
    });
    return true;
  }
  return false;
}
