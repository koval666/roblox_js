import { playerHeight, playerRadius } from './collision';
import { doorTarget, type InteractionTarget } from './interaction';
import type { House, Pose } from './map';
import type { WallBox } from './structures';

export interface Door extends InteractionTarget {
  readonly kind: 'door';
  readonly hinge: Readonly<Pose>;
  readonly color: string;
  readonly collider: WallBox;
  isOpen: boolean;
  progress: number;
}

type PlayerPosition = Pick<Pose, 'x' | 'y' | 'z'>;
const swing = -Math.PI / 2;
const duration = 0.42;

export function createDoor(house: House): Door {
  const target = doorTarget(house);
  const depth = Math.min(0.1, house.wallThickness * 0.55, house.doorWidth * 0.08);
  const width = house.doorWidth - depth - 0.04 * house.doorWidth;
  const hinge = {
    x: target.x - width / 2 * Math.cos(house.yaw),
    y: house.y + Math.min(0.025, house.doorHeight * 0.01),
    z: target.z + width / 2 * Math.sin(house.yaw),
    yaw: house.yaw,
  };
  return {
    ...target, kind: 'door', hinge, color: house.color, isOpen: false, progress: 0,
    collider: {
      x: target.x, y: hinge.y, z: target.z, yaw: hinge.yaw,
      width, height: house.doorHeight - 2 * (hinge.y - house.y), depth,
    },
  };
}

function sweepsThroughPlayer(door: Door, player: PlayerPosition, progress: number) {
  const { collider, hinge } = door;
  if (player.y >= collider.y + collider.height || player.y + playerHeight <= collider.y) return false;

  // В системе створки игрок описывает дугу с центром в петле. Проверяем её
  // концы и пересечения с гранями коллайдера, расширенного на радиус игрока.
  const cos = Math.cos(collider.yaw);
  const sin = Math.sin(collider.yaw);
  const dx = player.x - hinge.x;
  const dz = player.z - hinge.z;
  const x = dx * cos - dz * sin;
  const z = dx * sin + dz * cos;
  const turn = (progress - door.progress) * swing;
  const minX = -playerRadius;
  const maxX = collider.width + playerRadius;
  const maxZ = collider.depth / 2 + playerRadius;
  const radiusSquared = x * x + z * z;
  if (radiusSquared > maxX * maxX + maxZ * maxZ) return false;

  function inside(testX: number, testZ: number) {
    const margin = 1e-7;
    return testX > minX + margin && testX < maxX - margin && Math.abs(testZ) < maxZ - margin;
  }

  if (inside(x, z) || inside(x * Math.cos(turn) - z * Math.sin(turn),
    x * Math.sin(turn) + z * Math.cos(turn))) return true;

  function crosses(edgeX: number, edgeZ: number) {
    const angle = Math.atan2(x * edgeZ - z * edgeX, x * edgeX + z * edgeZ);
    return angle > Math.min(0, turn) && angle < Math.max(0, turn);
  }

  for (const edgeX of [minX, maxX]) {
    const edgeZ = Math.sqrt(radiusSquared - edgeX * edgeX);
    if (edgeZ <= maxZ && (crosses(edgeX, edgeZ) || crosses(edgeX, -edgeZ))) return true;
  }
  for (const edgeZ of [-maxZ, maxZ]) {
    const edgeX = Math.sqrt(radiusSquared - edgeZ * edgeZ);
    if ((edgeX >= minX && edgeX <= maxX && crosses(edgeX, edgeZ))
      || (-edgeX >= minX && -edgeX <= maxX && crosses(-edgeX, edgeZ))) return true;
  }
  return false;
}

export function toggleDoor(door: Door, player: PlayerPosition): boolean {
  if (door.isOpen && sweepsThroughPlayer(door, player, 0)) return false;
  door.isOpen = !door.isOpen;
  return true;
}

export function updateDoor(door: Door, player: PlayerPosition, seconds: number): void {
  const target = door.isOpen ? 1 : 0;
  if (seconds <= 0 || door.progress === target) return;
  const step = Math.min(seconds / duration, Math.abs(target - door.progress));
  const progress = door.progress + Math.sign(target - door.progress) * step;
  if (sweepsThroughPlayer(door, player, progress)) {
    // Игрок мог войти на траекторию уже после начала закрытия.
    if (!door.isOpen) door.isOpen = true;
    return;
  }

  door.progress = progress;
  const { collider, hinge } = door;
  collider.yaw = hinge.yaw + swing * progress;
  collider.x = hinge.x + collider.width / 2 * Math.cos(collider.yaw);
  collider.z = hinge.z - collider.width / 2 * Math.sin(collider.yaw);
}
