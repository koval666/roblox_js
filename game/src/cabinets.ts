import type { InteractionTarget } from './interaction';
import type { House } from './map';
import { houseFloor, type WallBox } from './structures';

export interface CabinetTarget extends InteractionTarget {
  readonly kind: 'cupboard' | 'drawer';
  isOpen: boolean;
  progress: number;
}

export interface Cabinet {
  readonly id: string;
  readonly collider: WallBox;
  readonly targets: readonly [CabinetTarget, CabinetTarget];
}

const width = 1.52;
const height = 1.86;
const depth = 0.6;
const panel = 0.045;
const dividerX = 0.17;
const drawerY = 1.12;
const drawerHeight = 0.25;
const frontClearance = 0.45;
const cupboardBay = { left: -width / 2 + panel, right: dividerX - panel / 2 };
const drawerBay = { left: dividerX + panel / 2, right: width / 2 - panel };

export const cabinetDesign = {
  depth, panel, dividerX, cupboardBay, drawerBay, drawerY, drawerHeight, frontClearance,
  handleY: 1.23, drawerTravel: 0.32, doorSwing: Math.PI * 0.46,
};

export function createCabinets(house: House): Cabinet[] {
  const back = house.depth / 2 - house.wallThickness;
  const left = -house.width / 2 + house.wallThickness;
  const floor = houseFloor(house);
  const y = floor.y + floor.height;
  const sin = Math.sin(house.yaw);
  const cos = Math.cos(house.yaw);

  function position(x: number, z: number) {
    return { x: house.x + x * cos + z * sin, z: house.z - x * sin + z * cos };
  }

  return [0, 1].map(index => {
    const id = `${house.id}-cabinet-${index + 1}`;
    const x = left + 0.22 + width / 2 + index * (width + 0.16);
    const z = back - 0.15 - depth / 2;
    // Постоянная граница оставляет место для полного хода створок и ящика.
    const collider = {
      ...position(x, z - frontClearance / 2), y, yaw: house.yaw, width, height, depth: depth + frontClearance,
    };
    function target(kind: CabinetTarget['kind'], offset: number, elevation: number): CabinetTarget {
      return {
        id: `${id}-${kind}`, kind, ...position(x + offset, z - depth / 2 - 0.035),
        y: y + elevation, collider, isOpen: false, progress: 0,
      };
    }

    const cupboardX = (cupboardBay.left + cupboardBay.right) / 2;
    const drawerX = (drawerBay.left + drawerBay.right) / 2;
    return {
      id, collider,
      targets: [target('cupboard', cupboardX, cabinetDesign.handleY), target('drawer', drawerX, drawerY)],
    };
  });
}

export function toggleCabinet(target: CabinetTarget): boolean {
  target.isOpen = !target.isOpen;
  return true;
}

export function updateCabinets(cabinets: readonly Cabinet[], seconds: number): void {
  if (seconds <= 0) return;
  for (const { targets } of cabinets) {
    for (const target of targets) {
      const step = seconds / (target.kind === 'cupboard' ? 0.4 : 0.3);
      target.progress = target.isOpen ? Math.min(1, target.progress + step) : Math.max(0, target.progress - step);
    }
  }
}
