import type { BlockBuilding } from './blocks';
import type { Cabinet, CabinetTarget } from './cabinets';
import type { CarrySet } from './carry';
import { publicInteriors, type PublicRoom } from './publicRooms';
import type { RestPlace } from './rest';
import { schoolAuditoriumId } from './school';
import { localBox, type WallBox } from './structures';

const designs = {
  chair: [0.86, 1.04, 0.87], clinicChair: [0.88, 1.03, 0.85], officeChair: [0.83, 1.1, 0.8],
  bed: [1.18, 0.93, 2.25], clinicBed: [1.12, 0.97, 2.22], dentalChair: [0.95, 1.1, 1.68],
  desk: [1.28, 0.78, 0.76], computer: [1.6, 1.36, 0.8],
  schoolDesk: [0.94, 0.78, 0.65], whiteboard: [2.55, 2.32, 0.17],
  reception: [2.3, 1.43, 0.92], clinicDesk: [2.65, 1.52, 0.98],
  bookTable: [1.36, 0.76, 0.72], cafeTable: [1.3, 0.77, 0.77], artDesk: [1.14, 1.48, 0.63],
  blackboard: [1.6, 2.08, 0.18], labBench: [1.5, 1.2, 0.52],
  shelves: [1.35, 1.95, 0.51], bookcase: [1.43, 1.9, 0.5], display: [1.47, 1.22, 0.69],
  wardrobe: [1.1, 1.94, 0.84], lockers: [1.02, 1.87, 0.84], clothing: [1.45, 1.72, 0.65],
  curtain: [0.23, 2.13, 1.85], kitchen: [1.67, 1.28, 0.75], workbench: [1.57, 1.54, 0.71],
  washer: [0.94, 1.13, 0.74], arcade: [0.9, 1.72, 0.75], mirror: [1.33, 2.02, 0.41],
  gym: [0.78, 1.23, 1.52], stableRack: [1.16, 1.4, 0.65],
  planter: [0.58, 0.96, 0.57], toyBox: [1.24, 0.71, 0.67],
  bakery: [1.52, 1.2, 0.82], butcher: [1.52, 1.2, 0.82],
  cinemaSeat: [0.86, 1.12, 0.83], cinemaScreen: [3.76, 3.25, 0.28],
  cinemaPoster: [1.55, 2.26, 0.1], popcornCounter: [1.58, 0.99, 0.79],
  motelCounter: [3.2, 1.16, 0.84], motelBath: [2.75, 0.68, 1.92],
  motelBed: [1.58, 1.18, 2.38], motelSofa: [2.13, 0.96, 0.92], motelTv: [2.22, 1.62, 0.43],
} as const;

export type PublicFurnitureKind = keyof typeof designs;
export type PublicProp = {
  kind: PublicFurnitureKind;
  bounds: WallBox;
  cabinet?: Cabinet;
};

type FurnishedRoom = {
  id: string;
  props: PublicProp[];
  places: RestPlace[];
  tables: CarrySet[];
  cabinets: Cabinet[];
};

export type PublicFurnishings = {
  building: BlockBuilding;
  rooms: FurnishedRoom[];
  places: RestPlace[];
  tables: CarrySet[];
  cabinets: Cabinet[];
  colliders: WallBox[];
};

type Arrangement = readonly PublicFurnitureKind[];
const reception = ['reception', 'officeChair', 'planter', 'chair'] as const;
const hall = ['chair', 'planter', 'chair'] as const;
const clinical = ['clinicBed', 'curtain', 'clinicChair', 'labBench', 'clinicBed'] as const;
const office = ['computer', 'officeChair', 'wardrobe'] as const;
const reading = ['bookTable', 'chair', 'bookcase', 'bookcase'] as const;
const storage = ['wardrobe', 'shelves', 'shelves'] as const;
const sales = ['display', 'shelves', 'reception', 'shelves'] as const;
const dining = ['cafeTable', 'chair', 'cafeTable', 'chair', 'cafeTable', 'chair'] as const;
const kitchen = ['kitchen', 'shelves', 'workbench'] as const;
const workshop = ['workbench', 'wardrobe', 'shelves'] as const;
const accommodation = ['bed', 'wardrobe', 'chair', 'cafeTable'] as const;

const arrangements: Record<string, Record<string, Arrangement>> = {
  'town-police': { reception, briefing: ['desk', 'officeChair', 'blackboard', 'chair'], interview: ['desk', 'chair'],
    'cell-2': ['shelves'],
    office, landing: hall, archives: storage, staff: dining },
  'town-daycare': { reception, playroom: ['toyBox', 'chair', 'shelves'], 'nap-room': accommodation,
    'activity-room': ['artDesk', 'chair', 'toyBox'] },
  'town-hospital': { reception: ['clinicDesk', 'officeChair', 'clinicChair', 'clinicChair'],
    emergency: clinical, xray: ['clinicBed', 'computer'], examination: clinical, landing: ['clinicChair', 'clinicChair', 'planter'],
    wards: clinical, treatment: clinical, nurses: ['computer', 'officeChair', 'wardrobe'],
    'operating-room': ['clinicBed', 'computer'], laboratory: ['labBench', 'wardrobe'] },
  'town-school': { lobby: ['lockers', 'lockers', 'lockers', 'lockers', 'lockers'],
    classroom: ['artDesk', 'chair', 'artDesk', 'chair', 'artDesk', 'chair'],
    science: ['labBench', 'chair', 'blackboard', 'labBench', 'shelves'], gym: ['chair', 'chair', 'shelves'],
    gallery: ['lockers', 'lockers', 'lockers'], staff: office, cafeteria: dining, janitor: ['wardrobe'] },
  'town-hall': { reception, records: storage, services: office, landing: hall,
    council: ['desk', 'officeChair', 'desk', 'officeChair', 'blackboard', 'chair'], office },
  'town-fire': { 'engine-bay': ['workbench', 'lockers', 'lockers'], equipment: storage, maintenance: workshop,
    landing: hall, watch: office, staff: accommodation },
  'town-jetts': { dining, kitchen, service: reception },
  'town-grocery': { sales: ['bakery', 'shelves', 'reception', 'butcher'], stock: storage },
  'town-plaza': { concourse: hall, clothes: ['clothing', 'mirror', 'reception'], furniture: ['chair', 'bed', 'wardrobe'],
    games: ['arcade', 'arcade', 'arcade'], news: ['computer', 'officeChair', 'computer', 'blackboard'],
    food: dining, pizza: kitchen, subs: kitchen, 'asian-food': kitchen, gym: ['gym', 'gym', 'chair'],
    dance: ['mirror', 'mirror', 'chair', 'shelves'] },
  'town-food-mart': { sales, stock: storage },
  'town-greasy-gary': { workshop, parts: storage, office },
  'town-bank': { lobby: reception, office, vault: ['lockers', 'lockers', 'lockers'] },
  'town-rockstar': { sales: ['clothing', 'display', 'clothing'], 'fitting-room': ['mirror', 'chair', 'clothing'] },
  'town-dentist': { reception, treatment: ['dentalChair', 'labBench'], sterilization: ['labBench', 'wardrobe'] },
  'town-starbrooks': { dining, prep: kitchen },
  'town-zerizon': { sales: ['display', 'computer', 'display'], repair: workshop },
  'town-library': { stacks: ['bookcase', 'bookcase', 'bookcase', 'bookTable'], reading },
  'town-post-office': { lobby: reception, sorting: ['workbench', 'lockers', 'shelves'] },
  'town-pet-adoption': { reception, animals: ['toyBox', 'chair', 'toyBox'], care: ['labBench', 'shelves'] },
  'town-pet-hospital': { reception: ['planter'], surgery: ['labBench'], laundromat: ['washer', 'washer', 'wardrobe'] },
  'town-brick': { dining, kitchen },
  'town-apartments': { lobby: hall, landing: hall },
  'town-salon': { chairs: ['mirror', 'officeChair', 'mirror', 'officeChair'], manicure: ['desk', 'officeChair', 'mirror'],
    club: ['cafeTable', 'chair', 'mirror', 'chair'], 'club-backstage': ['mirror', 'clothing', 'chair'] },
  'town-arcade': { games: ['arcade', 'arcade', 'arcade', 'arcade', 'chair'], service: storage,
    dessert: dining, 'dessert-prep': kitchen },
  'town-frank': { 'sales-floor': ['reception', 'officeChair', 'display'], handover: office, landing: hall, 'sales-office': office },
  'airport-terminal': { 'airport-check-in': reception, 'airport-security': ['reception', 'display', 'shelves'],
    'airport-gate': ['clinicChair', 'clinicChair', 'clinicChair', 'clinicChair', 'display'] },
  'airport-tower': { lobby: ['planter'], dispatch: ['computer', 'officeChair', 'computer'] },
  'airport-hangar': { bay: ['workbench', 'shelves', 'wardrobe'], workshop },
  stables: { tack: ['stableRack', 'stableRack', 'chair'] },
};

function arrangement(building: BlockBuilding, room: PublicRoom): Arrangement {
  const suffix = room.id.startsWith(`${building.id}-`) ? room.id.slice(building.id.length + 1) : room.id.slice(5);
  if (building.id === 'stables' && suffix.startsWith('stall-')) return ['stableRack'];
  if ((building.id === 'town-motel' && suffix.startsWith('room-'))
    || (building.id === 'town-apartments' && suffix.startsWith('unit-'))) return accommodation;
  // У терминала внутренние названия уже начинаются на airport-.
  return arrangements[building.id][building.id === 'airport-terminal' ? room.id : suffix];
}

function furnishCinema(result: FurnishedRoom, bounds: WallBox) {
  const box = localBox(bounds);
  function prop(kind: PublicFurnitureKind, x: number, z: number, turn: number) {
    const [width, height, depth] = designs[kind];
    const collider = box(x, 0, z, width, height, depth);
    collider.yaw += turn;
    result.props.push({ kind, bounds: collider });
    return collider;
  }

  prop('cinemaScreen', bounds.width / 2 - 0.25, 0, -Math.PI / 2);
  prop('cinemaPoster', -3.35, -bounds.depth / 2 + 0.14, 0);
  const counter = prop('popcornCounter', -3.25, bounds.depth / 2 - 0.51, Math.PI);
  const bucket = localBox(counter)(0.39, counter.height, 0.13, 0, 0, 0);
  result.tables.push({ table: counter, items: [{
    id: `${result.id}-popcorn`, kind: 'popcorn', collider: counter, x: bucket.x, y: bucket.y, z: bucket.z,
  }] });

  // Ряды развёрнуты к боковой стене, вдоль свободного прохода к экрану.
  for (const [row, x] of [-0.55, 1.65].entries()) {
    for (const [seat, z] of [-1.10, 0.04].entries()) {
      const collider = prop('cinemaSeat', x, z, Math.PI / 2);
      const surfaceHeight = 0.56;
      result.places.push({ id: `${result.id}-seat-${row + 1}-${seat + 1}`, x: collider.x, z: collider.z, yaw: collider.yaw,
        y: collider.y + surfaceHeight + 0.2, collider, surfaceHeight, kind: 'chair' });
    }
  }
}

function furnishSchoolStudy(result: FurnishedRoom, bounds: WallBox) {
  const box = localBox(bounds);
  function prop(kind: PublicFurnitureKind, x: number, z: number, turn: number) {
    const [width, height, depth] = designs[kind];
    const collider = box(x, 0, z, width, height, depth);
    collider.yaw += turn;
    result.props.push({ kind, bounds: collider });
    return collider;
  }

  const front = -bounds.width / 2;
  prop('whiteboard', front + 0.19, 0, Math.PI / 2);
  prop('desk', front + 1.32, 1.13, Math.PI / 2);
  for (const x of [-1.45, 1.7]) {
    for (const z of [-1.2, 1.2]) {
      prop('schoolDesk', x, z, -Math.PI / 2);
      const collider = prop('chair', x + 1.3, z, -Math.PI / 2);
      const { x: seatX, y, z: seatZ, yaw } = collider;
      const surfaceHeight = 0.57;
      result.places.push({ id: `${result.id}-seat-${result.places.length + 1}`, kind: 'chair',
        x: seatX, y: y + surfaceHeight + 0.2, z: seatZ, yaw, collider, surfaceHeight });
    }
  }
}

function furnishMotel(result: FurnishedRoom, bounds: WallBox) {
  const box = localBox(bounds);
  function place(kind: PublicFurnitureKind, x: number, z: number, yaw = 0) {
    const [width, height, depth] = designs[kind];
    const collider = box(x, 0, z, width, height, depth);
    collider.yaw += yaw;
    result.props.push({ kind, bounds: collider });
    return collider;
  }

  function rest(collider: WallBox, kind: RestPlace['kind'], surfaceHeight: number, suffix: string) {
    result.places.push({ id: `${result.id}-${suffix}`, x: collider.x, y: collider.y + surfaceHeight + 0.2,
      z: collider.z, yaw: collider.yaw, collider, surfaceHeight, kind });
  }

  if (result.id === 'town-motel-lobby') {
    place('motelCounter', 0, 2.48, Math.PI);
    place('planter', -2.35, 2.45);
  } else if (result.id === 'town-motel-room-4') {
    const bath = place('motelBath', -0.52, 2.42, Math.PI);
    rest(bath, 'chair', 0.47, 'bath');
    place('bookcase', 2.85, 1.53, -Math.PI / 2);
    place('planter', 2.73, 2.9);
  } else {
    const bed = place('motelBed', 1.49, 0.76, -Math.PI / 2);
    place('motelSofa', -1.52, 0.42);
    place('motelTv', -1.52, 3.14, Math.PI);
    rest(bed, 'bed', 0.59, 'bed');
  }
}

function furnishRoom(building: BlockBuilding, room: PublicRoom): FurnishedRoom {
  const result: FurnishedRoom = { id: room.id, props: [], places: [], tables: [], cabinets: [] };
  const { bounds, doorway } = room;
  if (room.id === 'town-plaza-cinema') {
    furnishCinema(result, bounds);
    return result;
  }
  if (['town-motel-lobby', 'town-motel-room-4', 'town-motel-room-5'].includes(room.id)) {
    furnishMotel(result, bounds);
    return result;
  }
  if (room.id === 'town-school-study') {
    furnishSchoolStudy(result, bounds);
    return result;
  }
  if (room.id === schoolAuditoriumId) {
    const box = localBox(bounds);
    const [width, height, depth] = designs.cinemaSeat;
    for (const x of [-1.7, 0.75]) {
      for (const z of [-1.21, 1.21]) {
        const collider = box(x, 0, z, width, height, depth);
        collider.yaw += Math.PI / 2;
        result.props.push({ kind: 'cinemaSeat', bounds: collider });
        const surfaceHeight = 0.56;
        result.places.push({ id: `${room.id}-seat-${result.places.length + 1}`, kind: 'chair',
          x: collider.x, y: collider.y + surfaceHeight + 0.2, z: collider.z, yaw: collider.yaw, collider, surfaceHeight });
      }
    }
    return result;
  }
  const box = localBox(bounds);
  const doorwaySide = doorway && Math.sin(doorway.yaw - bounds.yaw);
  // У боковой двери используем внешнюю стену напротив проёма. В холлах
  // остаются свободными полоса посередине и подходы к дверям на торцах.
  const side = room.id === 'town-fire-landing' ? 1
    : doorwaySide && Math.abs(doorwaySide) > 0.5 ? Math.sign(doorwaySide) : -1;
  const gap = 0.27;
  const edgeGap = bounds.depth < 2 ? 0.12 : 0.43;
  const wallLength = bounds.depth - 2 * edgeGap;
  const slots = arrangement(building, room).map(kind => {
    const [width, height, depth] = designs[kind];
    const turnBed = (kind === 'bed' || kind === 'clinicBed') && bounds.width < 5.5;
    return { kind, width, height, depth, turnBed, span: turnBed ? depth : width };
  });
  const fitted: typeof slots = [];
  let length = 0;
  for (const slot of slots) {
    if (length + slot.span > wallLength) break;
    fitted.push(slot);
    length += slot.span + gap;
  }
  let cursor = -(length - gap) / 2;

  for (const { kind, width, height, depth, turnBed, span } of fitted) {
    const z = cursor + span / 2;
    cursor += span + gap;
    const thickness = turnBed ? width : depth;
    const chair = kind === 'chair' || kind === 'clinicChair' || kind === 'officeChair';
    const backGap = chair ? 0.33 : 0.14;
    const collider = box(side * (bounds.width / 2 - backGap - thickness / 2), 0, z, width, height, depth);
    collider.yaw += -side * Math.PI / 2 + (turnBed ? Math.PI / 2 : 0);
    const id = `${room.id}-furniture-${result.props.length + 1}`;
    const prop: PublicProp = { kind, bounds: collider };
    result.props.push(prop);

    const bed = kind === 'bed' || kind === 'clinicBed' || kind === 'dentalChair';
    if (chair || bed) {
      const surfaceHeight = bed ? 0.59 : 0.57;
      const { x, y, z, yaw } = collider;
      result.places.push({ id, x, y: y + surfaceHeight + 0.2, z, yaw, collider, surfaceHeight, kind: bed ? 'bed' : 'chair' });
    }
    if (kind === 'bookTable' || kind === 'cafeTable') {
      const itemKind = kind === 'bookTable' ? 'book' : 'mug';
      const { x, y, z } = localBox(collider)(0, height, 0.22, 0, 0, 0);
      result.tables.push({ table: collider, items: [{ id: `${id}-${itemKind}`, kind: itemKind, x, y, z, collider }] });
    }
    if (kind === 'wardrobe' || kind === 'lockers') {
      const at = localBox(collider);
      function target(kind: CabinetTarget['kind'], lateral: number, height: number): CabinetTarget {
        const { x, y, z } = at(lateral, height, 0.1, 0, 0, 0);
        return { id: `${id}-${kind}`, kind, collider, x, y, z, isOpen: false, progress: 0 };
      }
      prop.cabinet = { id, collider, targets: [target('cupboard', -width * 0.24, 1.36), target('drawer', width * 0.27, 0.71)] };
      result.cabinets.push(prop.cabinet);
    }
  }
  return result;
}

export function createPublicFurniture(): PublicFurnishings[] {
  return publicInteriors.map(({ building, rooms: floorRooms }) => {
    const rooms = floorRooms.map(room => furnishRoom(building, room));
    return { building, rooms, places: rooms.flatMap(room => room.places), tables: rooms.flatMap(room => room.tables),
      cabinets: rooms.flatMap(room => room.cabinets), colliders: rooms.flatMap(room => room.props.map(prop => prop.bounds)) };
  });
}
