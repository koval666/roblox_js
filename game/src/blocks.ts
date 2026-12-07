import { islandPoint, isletHome } from './island';
import type { Pose } from './map';
import { createMotel } from './motel';
import { planeWalls } from './plane';
import type { RestPlace } from './rest';
import { localBox, type WallBox } from './structures';

type Entrance = { id: string; width: number; height: number; offset: number; at: Pose; approach: Pose };

export type BlockBuilding = WallBox & {
  id: string;
  label: string;
  color: string;
  entrances: Entrance[];
  rearEntrance?: Entrance;
  walls: WallBox[];
};

type Door = [id: string, offset: number, width: number, height: number];
type GroundStyle = 'paving' | 'parking' | 'drive' | 'field' | 'court' | 'paddock' | 'helipad' | 'deck';

export type BlockGround = WallBox & {
  id: string;
  style: GroundStyle;
  label?: string;
  bays?: number;
  // Смещение ряда вдоль локальной оси Z. По умолчанию ряд по центру.
  bayCenter?: number;
  reverseBays?: boolean;
};

export function parkingLayout(pad: BlockGround) {
  if (!pad.bays) throw new Error(`Нет парковочных мест у ${pad.id}`);
  const centerZ = pad.bayCenter ?? 0;
  const depth = Math.min(5.2, pad.depth - 2 * Math.abs(centerZ) - 0.3);
  const back = centerZ + (pad.reverseBays ? -1 : 1) * depth / 2;
  return { pitch: pad.width / pad.bays, centerZ, depth, back };
}

const east = -Math.PI / 2;
const west = Math.PI / 2;
const north = Math.PI;
const south = 0;

function building(id: string, label: string, color: string, x: number, z: number,
  width: number, depth: number, height: number, yaw: number, doors: readonly Door[] = [['main', 0, 2.3, 2.7]],
  rearDoor?: Door,
): BlockBuilding {
  const pose = { x, y: 0, z, yaw };
  const box = localBox(pose);
  const thickness = 0.24;
  const sideX = (width - thickness) / 2;
  const faceZ = (depth - thickness) / 2;
  const walls: WallBox[] = [
    box(-sideX, 0, 0, thickness, height, depth - 2 * thickness),
    box(sideX, 0, 0, thickness, height, depth - 2 * thickness),
    { ...box(0, height, 0, width + 0.28, 0.18, depth + 0.28), surface: 'flat' },
  ];
  function face(openings: readonly Door[], side: -1 | 1): Entrance[] {
    const point = (offset: number, distance: number): Pose => {
      const { x, y, z, yaw } = box(offset, 0, side * distance, 0, 0, 0);
      return { x, y, z, yaw: yaw + (side === 1 ? Math.PI : 0) };
    };
    let left = -width / 2;
    const entrances = openings.map(([doorId, offset, doorWidth, doorHeight]) => {
      const start = offset - doorWidth / 2;
      walls.push(box((left + start) / 2, 0, side * faceZ, start - left, height, thickness));
      walls.push(box(offset, doorHeight, side * faceZ, doorWidth, height - doorHeight, thickness));
      left = offset + doorWidth / 2;
      return {
        id: `${id}-${doorId}`, width: doorWidth, height: doorHeight, offset,
        at: point(offset, depth / 2), approach: point(offset, depth / 2 + 1.3),
      };
    });
    walls.push(box((left + width / 2) / 2, 0, side * faceZ, width / 2 - left, height, thickness));
    return entrances;
  }
  const entrances = face(doors, -1);
  const [rearEntrance] = face(rearDoor ? [rearDoor] : [], 1);
  return { ...pose, id, label, color, width, height, depth, entrances, rearEntrance, walls };
}

const school = building('town-school', 'Городская школа', '#D8A76C', -25, 72, 31, 14, 7.4, south,
  [['main', 0, 3.5, 3.0]], ['field-exit', 7.5, 2.3, 2.8]);

// Границы и размеры — проектная разметка G05. Локальная ось −Z смотрит на улицу.
export const blockBuildings: readonly BlockBuilding[] = [
  building('town-police', 'Полиция', '#6088B4', 0, 37, 20, 16, 7.2, east),
  building('town-daycare', 'Детский центр', '#F1B784', -17, 34, 13, 15, 4.3, south),
  building('town-hospital', 'Городская больница', '#E9ECED', 2, 75, 22, 18, 8.8, east,
    [['ambulance', -7, 3.5, 3.1], ['main', 2, 3.2, 3]]),
  school,
  building('town-hall', 'Мэрия', '#E1D2BC', 47, 70, 13, 17, 8.5, west),
  building('town-fire', 'Пожарная часть', '#C46B5A', 47, 86, 14, 17, 7.0, west,
    [['engine', -4.4, 4.1, 4.2], ['engine-2', 0.2, 4.1, 4.2], ['main', 4.5, 2.1, 2.7]]),

  building('town-jetts', 'Jett’s Jungle Nuggets', '#E8AC56', 8.5, -38, 19, 14, 5.3, north),
  createMotel(),
  building('town-grocery', 'Продукты', '#72A277', 45.5, -0.7, 12, 15, 5.6, west,
    [['main', 3, 3.2, 2.9]]),
  building('town-plaza', 'Haven Plaza', '#B1B5C0', 51, -40, 26, 24, 8.8, west,
    [['main', 0, 4.4, 3.1]]),
  building('town-food-mart', 'Food Mart', '#7D9FB4', 87, -41, 15, 9, 5.3, north),
  building('town-greasy-gary', 'Greasy Gary’s Mechanic', '#B99563', 89.5, 3, 16, 13, 6.0, south,
    [['garage', -3, 5, 3.9], ['main', 4.5, 2.1, 2.7]]),

  building('town-bank', 'Банк', '#71949E', -42, -1.5, 10.5, 10, 6.2, east),
  building('town-rockstar', 'RockStar', '#AB809C', -42, 7, 6, 10, 4.6, east),
  building('town-dentist', 'Стоматология', '#91C3CC', -42, 13.2, 6, 10, 4.6, east),
  building('town-starbrooks', 'Starbrooks Coffee', '#80A780', -42, 19.4, 6, 10, 4.6, east),
  building('town-zerizon', 'Zerizon', '#577FA9', -42, 25.6, 6, 10, 4.6, east),
  building('town-library', 'Библиотека', '#BD9E77', -42, 31.8, 6, 10, 4.6, east),
  building('town-post-office', 'Почта', '#7F9ABB', -42, 38, 6, 10, 4.6, east),
  building('town-pet-adoption', 'Центр для питомцев', '#DBAA84', -42, 44.2, 6, 10, 4.6, east),
  building('town-pet-hospital', 'Ветклиника', '#A3BBBD', -42, 49.8, 4.8, 10, 7.4, east),
  building('town-brick', 'The Brick', '#B67C68', -53, 46, 10.2, 12, 5.3, north),

  building('town-apartments', 'Апартаменты', '#CFBAA0', 45.5, 11, 10.4, 15, 9.3, west),
  building('town-salon', 'Hair & Nails', '#CB9EB7', 45.5, 21, 9.2, 15, 7.2, west),
  building('town-arcade', 'Игровой зал', '#9C82C5', 45.5, 31, 10.4, 15, 7.2, west),
  building('town-frank', 'Big Frank’s Motors', '#7E9AA5', 45.5, 44.3, 14.8, 15, 8.0, west,
    [['main', -3, 2.4, 2.8], ['showroom', 3, 4.0, 3.2]]),

  building('airport-terminal', 'Аэропорт · Терминал', '#8FAEC4', 4.5, -91.5, 23, 17, 8.2, east,
    [['departures', -4.5, 3.5, 3.3], ['arrivals', 4.5, 3.5, 3.3]], ['gate-exit', -7.2, 2.7, 2.9]),
  // Открытая створка рядом со входом не пересекает путь по обратному маршу.
  building('airport-tower', 'Диспетчерская', '#A5B6C9', -13, -91.5, 6, 6, 14.2, east,
    [['main', -0.45, 2.3, 2.7]]),
  building('airport-hangar', 'Ангар', '#8C969D', -16, -123, 19, 15, 8, west,
    [['apron', 0, 11.2, 6.3]]),
  building('stables', 'Конюшни', '#AA886A', 60, 116, 11, 16, 5.7, west,
    [['stable', 0, 3.4, 2.9]]),
];

// Помещения над первыми этажами. Вход с улицы остаётся у базового объёма.
export const blockUpperRooms = [
  { id: 'town-club', buildingId: 'town-salon', label: 'Club Brooks', color: '#684879' },
  { id: 'town-dessert', buildingId: 'town-arcade', label: 'Кафе и десерты', color: '#E7AEBD' },
  { id: 'town-laundromat', buildingId: 'town-pet-hospital', label: 'Прачечная', color: '#648E9E' },
] as const;

function ground(id: string, style: GroundStyle, x: number, z: number, width: number, depth: number,
  options: Pick<BlockGround, 'label' | 'bays' | 'bayCenter' | 'reverseBays'> & { yaw?: number; y?: number } = {},
): BlockGround {
  const { yaw = 0, y = 0.024, ...details } = options;
  return { id, style, x, y, z, yaw, width, depth, height: 0.007, ...details };
}

const pier = islandPoint(549, 310);
const courts = islandPoint(210, 123);
const schoolField = ground('town-school-field', 'field', -25, 91, 29, 20, { label: 'Школьное поле' });
const schoolExit = school.rearEntrance!;
const fieldGap = schoolField.z - schoolField.depth / 2 - schoolExit.at.z;
const drive = (id: string, x: number, z: number, width: number, depth: number) =>
  ground(id, 'drive', x, z, width, depth, { y: 0.028 });
const deck = {
  ...ground('shore-pier', 'deck', pier.x, pier.z + 0.5, 6, 22.5, { label: 'Пирс', y: 0 }),
  height: 0.14,
};

const isletDeck = {
  ...ground('islet-pier', 'deck', isletHome.x, 324, 4, 18, { y: 0 }),
  height: 0.14,
};
const pathStart = isletDeck.z + isletDeck.depth / 2;
const pathEnd = isletHome.z - 4;

export const blockGround: readonly BlockGround[] = [
  ground('town-police-parking', 'parking', 13.25, 35, 16, 10.5, { bays: 4, bayCenter: 0.65, yaw: east }),
  drive('town-police-drive', 19.75, 31.5, 2.5, 5.2),
  ground('town-daycare-path', 'paving', -17, 22.75, 3.2, 7.5),
  ground('town-school-path', 'paving', -25, 64, 5.2, 2),
  ground('town-school-field-path', 'paving', schoolExit.at.x, schoolExit.at.z + fieldGap / 2,
    schoolExit.width + 1, fieldGap),
  schoolField,
  ground('town-hospital-ambulance', 'parking', 14.75, 70.4, 9.6, 7.5,
    { bays: 2, bayCenter: 0.78, reverseBays: true, yaw: west }),
  drive('town-hospital-drive', 19.75, 69, 2.5, 5.8),
  ground('town-hospital-path', 'paving', 14.75, 77.3, 4.2, 7.5, { yaw: west }),
  ground('town-hall-path', 'paving', 37, 70, 4.2, 3, { yaw: west }),
  ground('town-fire-drive', 'paving', 37, 88.1, 9.6, 3, { yaw: west }),
  drive('town-fire-curb-cut', 34.25, 88.1, 2.5, 9.6),
  ground('town-grocery-path', 'paving', 36.75, -3.7, 4.2, 2.5, { yaw: west }),
  ground('town-jetts-terrace', 'paving', 8.5, -27.75, 19, 6.5, { label: 'Терраса' }),
  ground('town-motel-parking', 'parking', -18, -28.5, 24, 8, { bays: 7, bayCenter: -0.3, yaw: north }),
  drive('town-motel-drive', -23.5, -23.25, 5.5, 2.5),
  ground('town-plaza-path', 'paving', 37.25, -40, 5.5, 3.5, { yaw: west }),
  ground('town-plaza-parking', 'parking', 45.75, -80.75, 47.5, 20.5, { bays: 13, bayCenter: 7.5, yaw: west }),
  drive('town-plaza-drive', 34.25, -62, 2.5, 7.2),
  ground('town-rotten-robbie', 'paving', 86.5, -34, 22, 19, { label: 'Rotten Robbie' }),
  drive('town-rotten-drive', 81.25, -23.25, 5.5, 2.5),
  ground('town-greasy-gary-parking', 'parking', 89.5, -5.5, 16, 4, { bays: 4 }),
  drive('town-greasy-gary-drive', 86.5, -8.75, 5.5, 2.5),
  ground('town-police-pad', 'helipad', 0, 37, 11.5, 11.5, { y: 7.39 }),
  ground('town-hospital-pad', 'helipad', 4, 77, 12, 12, { y: 8.99 }),
  ground('town-frank-pad', 'helipad', 45.5, 44.5, 10.5, 10.5, { y: 8.19 }),

  ground('airport-front', 'parking', 15.75, -91.5, 23, 5.5, { bays: 4, reverseBays: true, yaw: west }),
  ground('airport-access-drive', 'paving', 15.75, -78.75, 5.5, 2.5),
  ground('airport-apron', 'paving', -44, -116, 40, 50, { label: 'Перрон' }),
  ground('stables-access', 'paving', 43.75, 116, 16.5, 4.8),
  drive('stables-drive', 34.25, 116, 2.5, 4.8),
  ground('stables-paddock', 'paddock', 82, 111, 23, 24, { label: 'Выгул' }),
  ground('rise-courts', 'paving', courts.x, courts.z, 32, 38, { label: 'Площадки' }),
  drive('rise-courts-access', courts.x + 16.75, courts.z, 1.5, 3.5),
  ground('rise-court-top-left', 'court', courts.x - 7.5, courts.z - 9.5, 12, 16, { y: 0.04 }),
  ground('rise-court-top-right', 'court', courts.x - 7.5, courts.z + 9.5, 12, 16, { y: 0.04 }),
  ground('rise-court-bottom-left', 'court', courts.x + 7.5, courts.z - 9.5, 12, 16, { y: 0.04 }),
  ground('rise-court-bottom-right', 'court', courts.x + 7.5, courts.z + 9.5, 12, 16, { y: 0.04 }),
  deck,
  isletDeck,
  ground('islet-path', 'paving', isletHome.x, (pathStart + pathEnd) / 2, 2.4, pathEnd - pathStart),
];

type Shelter = WallBox & { id: string; label: string; color: string };

export const blockShelters: readonly Shelter[] = [
  { id: 'town-metro-entrance', label: 'Метро', x: -13.5, y: 0, z: -5.95, width: 6, height: 2.8, depth: 1.9, yaw: 0, color: '#324653' },
  { id: 'town-stop-bank', label: 'Банк', x: -21, y: 0, z: -6, width: 4, height: 2.7, depth: 1.5, yaw: 0, color: '#618793' },
  { id: 'town-stop-rotten', label: 'Заправка', x: 88, y: 0, z: -23.75, width: 4, height: 2.7, depth: 1.5, yaw: north, color: '#618793' },
  { id: 'stop-hospital', label: 'Больница', x: 17.5, y: 0, z: 90, width: 4, height: 2.7, depth: 1.5, yaw: east, color: '#618793' },
  { id: 'stop-airport', label: 'Аэропорт', x: 17.5, y: 0, z: -104.75, width: 3.3, height: 2.7, depth: 1.5, yaw: east, color: '#618793' },
  { id: 'town-rotten-pumps', label: 'Rotten Robbie', x: 86.5, y: 0, z: -31.5, width: 15, height: 4.1, depth: 4.7, yaw: north, color: '#6488AF' },
];

export function shelterParts(shelter: Shelter): WallBox[] {
  const { width, depth, height } = shelter;
  const box = localBox(shelter);
  return [
    { ...box(0, height - 0.28, 0, width, 0.28, depth), surface: 'flat' },
    ...[-1, 1].map(side => box(side * (width / 2 - 0.24), 0, depth / 2 - 0.23, 0.23, height, 0.23)),
  ];
}

export { blockPlane } from './plane';

export const blockSurfaces: WallBox[] = [deck, isletDeck].map(pad => ({ ...pad, surface: 'flat' }));

// По обе стороны входа оставляем проход от перехода к ресторану.
const terrace = localBox(blockGround.find(pad => pad.id === 'town-jetts-terrace')!);
export const cafeTables = [-5, 5].map(x => terrace(x, 0, 0, 1.45, 0.88, 1.45));
export const cafeSeats = cafeTables.flatMap((table, index) => [-1, 1].map((side): RestPlace => {
  const collider = localBox(table)(side * 1.55, 0, 0, 0.82, 1.14, 0.82);
  collider.yaw = -side * Math.PI / 2;
  return { ...collider, y: collider.y + 0.78, kind: 'chair', surfaceHeight: 0.58,
    id: `town-jetts-seat-${index}-${side > 0 ? 'right' : 'left'}`, collider };
}));
const canopy = localBox(blockShelters.find(shelter => shelter.id === 'town-rotten-pumps')!);
export const fuelPumps = [-4, 2.7].map(x => canopy(x, 0, 0, 1.28, 2.1, 0.92));
const field = localBox(schoolField);
export const goalFrames = [-13.6, 13.6].flatMap(x => [
  field(x, 0, -2.5, 0.16, 2.7, 0.16), field(x, 0, 2.5, 0.16, 2.7, 0.16),
  field(x, 2.7, 0, 0.16, 0.16, 5.16),
]);

export const blockWalls: WallBox[] = [
  ...blockBuildings.flatMap(building => building.walls),
  ...blockShelters.flatMap(shelterParts),
  ...planeWalls,
  ...blockSurfaces,
  ...cafeTables, ...cafeSeats.map(seat => seat.collider), ...fuelPumps, ...goalFrames,
];
