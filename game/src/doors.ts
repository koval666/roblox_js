import { playerHeight, playerRadius } from './collision';
import { doorTarget, type InteractionTarget } from './interaction';
import type { House, Pose } from './map';
import type { WallBox } from './structures';

export interface Door extends InteractionTarget {
  readonly kind: 'door';
  readonly hinge: Readonly<Pose>;
  readonly hingeSide: 'left' | 'right';
  readonly color: string;
  readonly finish?: 'storefront' | 'service';
  readonly collider: WallBox;
  secondLeaf?: Door;
  isOpen: boolean;
  progress: number;
}

type PlayerPosition = Pick<Pose, 'x' | 'y' | 'z'>;
const swing = -Math.PI / 2;
const duration = 0.42;

export function createDoor(house: House): Door {
  const target = doorTarget(house);
  return createDoorLeaf({ ...target, y: house.y, yaw: house.yaw },
    house.doorWidth, house.doorHeight, house.wallThickness, house.color);
}

export function createDoorLeaf(
  opening: Pose & { id: string }, openingWidth: number, openingHeight: number, wallThickness: number,
  color: string, finish?: Door['finish'], hingeSide: Door['hingeSide'] = 'left', leafWidth?: number,
): Door {
  const { id, x, y, z, yaw } = opening;
  const depth = Math.min(0.1, wallThickness * 0.55, openingWidth * 0.08);
  const width = leafWidth ?? openingWidth * 0.96 - depth;
  const halfSpan = hingeSide === 'left' ? width / 2 : -width / 2;
  const hinge = {
    x: x - halfSpan * Math.cos(yaw),
    y: y + Math.min(0.025, openingHeight * 0.01),
    z: z + halfSpan * Math.sin(yaw),
    yaw,
  };
  return {
    id, x, y: y + openingHeight / 2, z, kind: 'door', hinge, hingeSide, color, finish, isOpen: false, progress: 0,
    collider: {
      x, y: hinge.y, z, yaw, width, height: openingHeight - 2 * (hinge.y - y), depth,
    },
  };
}

export function createDoubleDoor(opening: Pose & { id: string }, width: number, height: number, color: string) {
  // У внешних петель оставляем зазор для поворота, у центрального стыка — 1 см.
  const span = width / 2 - 0.055;
  const leaf = (side: number) => createDoorLeaf({
    ...opening, id: side < 0 ? opening.id : opening.id + '-right',
    x: opening.x + side * (span / 2 + 0.005) * Math.cos(opening.yaw),
    z: opening.z - side * (span / 2 + 0.005) * Math.sin(opening.yaw),
  }, width / 2, height, 0.14, color, 'service', side < 0 ? 'left' : 'right', span);
  const door = leaf(-1);
  door.secondLeaf = leaf(1);
  // Действие остаётся в центре проёма при любом угле обеих створок.
  door.x = opening.x;
  door.z = opening.z;
  return door;
}

function sweepsThroughPlayer(door: Door, player: PlayerPosition, progress: number): boolean {
  if (door.secondLeaf && sweepsThroughPlayer(door.secondLeaf, player, progress)) return true;
  const { collider, hinge, hingeSide } = door;
  if (player.y >= collider.y + collider.height || player.y + playerHeight <= collider.y) return false;

  // В системе створки игрок описывает дугу с центром в петле. Проверяем её
  // концы и пересечения с гранями коллайдера, расширенного на радиус игрока.
  const cos = Math.cos(collider.yaw);
  const sin = Math.sin(collider.yaw);
  const dx = player.x - hinge.x;
  const dz = player.z - hinge.z;
  const x = (dx * cos - dz * sin) * (hingeSide === 'left' ? 1 : -1);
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
  if (door.secondLeaf) door.secondLeaf.isOpen = door.isOpen;
  return true;
}

export function updateDoor(door: Door, player: PlayerPosition, seconds: number): void {
  const target = door.isOpen ? 1 : 0;
  if (seconds <= 0 || door.progress === target) return;
  const step = Math.min(seconds / duration, Math.abs(target - door.progress));
  const progress = door.progress + Math.sign(target - door.progress) * step;
  if (sweepsThroughPlayer(door, player, progress)) {
    // Игрок мог войти на траекторию уже после начала закрытия.
    if (!door.isOpen) {
      door.isOpen = true;
      if (door.secondLeaf) door.secondLeaf.isOpen = true;
    }
    return;
  }

  setAngle(door, progress);
  if (door.secondLeaf) setAngle(door.secondLeaf, progress);
}

function setAngle(door: Door, progress: number) {
  door.progress = progress;
  const { collider, hinge, hingeSide } = door;
  const direction = hingeSide === 'left' ? 1 : -1;
  collider.yaw = hinge.yaw + direction * swing * progress;
  collider.x = hinge.x + direction * collider.width / 2 * Math.cos(collider.yaw);
  collider.z = hinge.z - direction * collider.width / 2 * Math.sin(collider.yaw);
}
