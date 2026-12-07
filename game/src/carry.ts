import type { InteractionTarget } from './interaction';
import type { House } from './map';
import { localBox, type WallBox } from './structures';

export interface CarryItem extends InteractionTarget {
  readonly kind: 'book' | 'mug' | 'popcorn';
  readonly collider: WallBox;
}

export const carryNames: Record<CarryItem['kind'], string> = {
  book: 'книгу',
  mug: 'кружку',
  popcorn: 'попкорн',
};

export interface CarrySet {
  table: WallBox;
  items: CarryItem[];
}

export function createCarrySet(house: House): CarrySet {
  const table = localBox(house)(3.35, 0, -0.6, 0.8, 0.8, 1.9);
  // Точка действия остаётся на столе и после того, как вещь взяли.
  function item(kind: CarryItem['kind'], offset: number): CarryItem {
    return {
      id: `${house.id}-${kind}`, kind, collider: table,
      x: table.x + offset * Math.sin(table.yaw),
      y: table.y + table.height,
      z: table.z + offset * Math.cos(table.yaw),
    };
  }
  return { table, items: [item('book', -0.48), item('mug', 0.48)] };
}

export function toggleCarry(player: { held: CarryItem | undefined }, item: CarryItem): void {
  if (!player.held) player.held = item;
  else if (player.held === item) player.held = undefined;
}
