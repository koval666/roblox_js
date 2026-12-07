import { segmentFraction } from './collision';
import type { House, Pose } from './map';
import type { WallBox } from './structures';

export interface InteractionTarget {
  id: string;
  x: number;
  y: number;
  z: number;
  collider?: WallBox;
}

export function doorTarget(house: House): InteractionTarget {
  const offset = (house.depth - house.wallThickness) / 2;
  return {
    id: house.id,
    x: house.x - offset * Math.sin(house.yaw),
    y: house.y + house.doorHeight / 2,
    z: house.z - offset * Math.cos(house.yaw),
  };
}

export function findInteraction<T extends InteractionTarget>(
  player: Pose, targets: readonly T[], walls: readonly WallBox[],
): T | undefined {
  const origin = { x: player.x, y: player.y + 1.2, z: player.z };
  const forwardX = Math.sin(player.yaw);
  const forwardZ = Math.cos(player.yaw);
  let nearest: T | undefined;
  let reach = 2.5;
  for (const target of targets) {
    const dx = target.x - origin.x;
    const dz = target.z - origin.z;
    const distance = Math.hypot(dx, target.y - origin.y, dz);
    if (distance > reach || (nearest && distance === reach)) continue;
    // Сектор ±60° относительно направления обзора в горизонтальной плоскости.
    if (dx * forwardX + dz * forwardZ < Math.hypot(dx, dz) * 0.5) continue;
    // Сам предмет может закрывать точку действия внутри своей модели.
    const obstacles = target.collider ? walls.filter(wall => wall !== target.collider) : walls;
    if (segmentFraction(origin, target, obstacles) < 1) continue;
    nearest = target;
    reach = distance;
  }
  return nearest;
}
