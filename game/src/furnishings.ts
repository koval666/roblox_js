import { createCabinets, type Cabinet } from './cabinets';
import { createCarrySet, type CarrySet } from './carry';
import type { InteractionTarget } from './interaction';
import type { House } from './map';
import { createRestPlaces, type RestPlace } from './rest';
import { houseFloor, localBox, type WallBox } from './structures';

export interface HomeProp {
  readonly kind: 'runner' | 'sink' | 'television' | 'nightstand' | 'parking-stripe' | 'toolboard';
  readonly bounds: WallBox;
  readonly collider?: WallBox;
}

export interface HomeFurnishings {
  readonly house: House;
  readonly places: RestPlace[];
  readonly tables: CarrySet[];
  readonly cabinets: Cabinet[];
  readonly props: HomeProp[];
  readonly colliders: WallBox[];
}

export function createFurnishings(house: House): HomeFurnishings {
  const props: HomeProp[] = [];
  if (!house.layout) return { house, places: [], tables: [], cabinets: [], props, colliders: [] };

  const [chair, bed] = createRestPlaces(house);
  const table = createCarrySet(house);
  const [cabinet] = createCabinets(house);
  const box = localBox(house);
  const floor = houseFloor(house);
  const ground = floor.y + floor.height - house.y;
  const upper = house.height / 2;
  const rightAngle = Math.PI / 2;

  function position(x: number, y: number, z: number, turn: number) {
    const bounds = box(x, y, z, 0, 0, 0);
    bounds.yaw += turn;
    return bounds;
  }

  // Переносим готовую механику вместе с её точками действий и общей границей.
  function move(collider: WallBox, targets: readonly InteractionTarget[],
    x: number, y: number, z: number, turn = 0) {
    const next = position(x, y, z, turn);
    const difference = next.yaw - collider.yaw;
    const sin = Math.sin(difference);
    const cos = Math.cos(difference);
    for (const target of targets) {
      const dx = target.x - collider.x;
      const dz = target.z - collider.z;
      Object.assign(target, {
        x: next.x + dx * cos + dz * sin,
        y: next.y + target.y - collider.y,
        z: next.z - dx * sin + dz * cos,
      });
    }
    Object.assign(collider, { x: next.x, y: next.y, z: next.z, yaw: next.yaw });
  }

  function rest(place: RestPlace, x: number, y: number, z: number, turn: number) {
    move(place.collider, [place], x, y, z, turn);
    return { ...place, yaw: place.collider.yaw };
  }

  function prop(kind: HomeProp['kind'], x: number, y: number, z: number,
    width: number, height: number, depth: number, turn = 0) {
    const bounds = box(x, y, z, width, height, depth);
    bounds.yaw += turn;
    const solid = kind === 'sink' || kind === 'television' || kind === 'nightstand';
    props.push({ kind, bounds, collider: solid ? bounds : undefined });
  }

  prop('runner', 0, ground + 0.005, 0.8, 1.18, 0.012, 3.35);
  let places: RestPlace[];
  if (house.layout === 'double') {
    move(table.table, table.items, -4.72, ground, -2.35);
    move(cabinet.collider, cabinet.targets, -4.38, ground, 3.72);
    prop('sink', -5.44, ground, 0.5, 1.48, 1.06, 0.62, -rightAngle);

    places = [
      rest(chair, -4.04, upper, -3.42, 0),
      rest(bed, -4.83, upper, 2.73, Math.PI),
    ];
    prop('television', -4.15, upper, 0.79, 1.64, 1.32, 0.56);
    prop('nightstand', -3.4, upper, 3.99, 0.6, 0.61, 0.48);
  } else {
    move(table.table, table.items, 4.28, ground, 1.5);
    move(cabinet.collider, cabinet.targets, 3.58, ground, -3.2, Math.PI);
    prop('sink', 4, ground, 3.45, 1.44, 1.06, 0.62);

    places = [
      rest(chair, -3.34, ground, -2.98, 0),
      rest(bed, -4.0, ground, 2.24, Math.PI),
    ];
    prop('television', -4.5, ground, -1.62, 1.54, 1.32, 0.56, -rightAngle);
    prop('nightstand', -2.82, ground, 3.47, 0.56, 0.61, 0.48);

    if (house.layout === 'garage') {
      for (const x of [6.35, 9.25]) prop('parking-stripe', x, ground + 0.006, -0.3, 0.08, 0.012, 6.35);
      prop('toolboard', 7.8, ground + 2.49, 3.73, 1.65, 0.52, 0.14);
    }
  }

  const colliders = [table.table, cabinet.collider, ...places.map(place => place.collider),
    ...props.flatMap(({ collider }) => collider ? [collider] : [])];
  return { house, places, tables: [table], cabinets: [cabinet], props, colliders };
}
