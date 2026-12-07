import { blockBuildings, blockUpperRooms, type BlockBuilding } from './blocks';
import { firePole, firePoleOpening } from './firePole';
import { motelId, motelParts, motelRooms } from './motel';
import { isVehicleEntrance } from './publicDoors';
import { localBox, type WallBox } from './structures';
import { schoolAuditoriumId, schoolStage, schoolStageDeckColor } from './school';

type RoomSpec = readonly [suffix: string, label: string, depthShare?: number];
type FloorPlan = {
  entry: RoomSpec;
  behind?: readonly RoomSpec[];
  left?: readonly RoomSpec[];
  right?: readonly RoomSpec[];
  hall?: 'left' | 'center' | 'right';
  entryDepth?: number;
  rearExitRoom?: string;
};

type BuildingPlan = {
  ground: FloorPlan;
  upper?: FloorPlan & { elevation: number };
};

export type PublicRoom = {
  id: string;
  label: string;
  bounds: WallBox;
  // XZ совпадает с проёмом. Нижняя грань по Y задаёт место таблички.
  doorway?: WallBox;
};

type InteriorPart = {
  kind: 'floor' | 'wall' | 'trim' | 'step' | 'guard' | 'finish' | 'stairStop' | 'pole' | 'poleGuard';
  bounds: WallBox;
  color?: string;
};

type PublicInterior = {
  building: BlockBuilding;
  rooms: PublicRoom[];
  parts: InteriorPart[];
};

const upperRoom = (id: typeof blockUpperRooms[number]['id']): RoomSpec => {
  const { label } = blockUpperRooms.find(room => room.id === id)!;
  return [id, label];
};

// Приоритет у проходов и подтверждённых назначений комнат. Размеры комнат,
// порядок дверей и число этажей — рабочая планировка.
const plans: Record<string, BuildingPlan> = {
  'town-police': {
    ground: {
      entry: ['reception', 'Дежурная часть'], hall: 'center',
      left: [['briefing', 'Комната инструктажа'], ['interview', 'Комната для бесед']],
      right: [['office', 'Кабинет дежурного'], ['cell-2', 'Камера № 2']],
    },
    upper: {
      elevation: 3.6, entry: ['landing', 'Верхний холл'],
      behind: [['archives', 'Архив'], ['staff', 'Комната отдыха']],
    },
  },
  'town-daycare': {
    ground: {
      entry: ['reception', 'Приёмная'], hall: 'center',
      left: [['playroom', 'Игровая'], ['nap-room', 'Тихая комната']],
      right: [['activity-room', 'Комната занятий']],
    },
  },
  'town-hospital': {
    ground: {
      entry: ['reception', 'Приёмная'], hall: 'center', entryDepth: 6.4,
      left: [['emergency', 'Неотложная помощь'], ['xray', 'Рентген и МРТ']],
      right: [['wards', 'Палаты'], ['operating-room', 'Операционная']],
    },
    upper: {
      elevation: 4.4, entry: ['landing', 'Холл второго этажа'], hall: 'center',
      left: [['examination', 'Смотровая'], ['treatment', 'Процедурная']],
      right: [['nurses', 'Пост медсестры'], ['laboratory', 'Лаборатория']],
    },
  },
  'town-school': {
    ground: {
      entry: ['lobby', 'Школьный холл'], hall: 'center',
      left: [['classroom', 'Кабинет рисования'], ['science', 'Кабинет естественных наук']],
      right: [['gym', 'Спортивный зал']], rearExitRoom: 'gym',
    },
    upper: {
      elevation: 3.7, entry: ['gallery', 'Школьная галерея'], hall: 'center',
      left: [['study', 'English'], ['cafeteria', 'Столовая']],
      right: [['staff', 'Учительская', 0.85], ['janitor', 'Janitor', 0.65], [schoolAuditoriumId, 'Auditorium', 1.55]],
    },
  },
  'town-hall': {
    ground: {
      entry: ['reception', 'Приёмная'], hall: 'left',
      right: [['records', 'Служба документов'], ['services', 'Городские услуги']],
    },
    upper: {
      elevation: 4.15, entry: ['landing', 'Верхний холл'],
      behind: [['council', 'Зал заседаний'], ['office', 'Кабинет']],
    },
  },
  'town-fire': {
    ground: {
      entry: ['engine-bay', 'Бокс пожарной техники'], hall: 'right', entryDepth: 8.2,
      left: [['equipment', 'Снаряжение'], ['maintenance', 'Мастерская']],
    },
    upper: {
      elevation: firePoleOpening.elevation, entry: ['landing', 'Дежурный этаж'], entryDepth: 5.95,
      behind: [['watch', 'Пост дежурного'], ['staff', 'Комната отдыха']],
    },
  },
  'town-jetts': {
    ground: {
      entry: ['dining', 'Обеденный зал'], hall: 'center',
      left: [['kitchen', 'Кухня']], right: [['service', 'Выдача заказов']],
    },
  },
  'town-grocery': {
    ground: { entry: ['sales', 'Торговый зал'], entryDepth: 8.4, behind: [['stock', 'Склад']] },
  },
  'town-plaza': {
    ground: {
      entry: ['concourse', 'Входной холл'], hall: 'center',
      left: [['clothes', 'Одежда'], ['furniture', 'Мебель']],
      right: [['cinema', 'Кинотеатр', 4.12], ['games', 'Игры', 4.17], ['news', 'Brookhaven News HQ', 7.33]],
    },
    upper: {
      elevation: 4.4, entry: ['food', 'Фуд-корт'], hall: 'center',
      left: [['pizza', 'Mo’s Pizza'], ['subs', 'Sub ’n’ Go'], ['asian-food', 'Азиатская кухня']],
      right: [['gym', 'Тренажёрный зал'], ['dance', 'Танцевальная студия']],
    },
  },
  'town-food-mart': {
    ground: { entry: ['sales', 'Торговый зал'], entryDepth: 5.7, behind: [['stock', 'Кладовая']] },
  },
  'town-greasy-gary': {
    ground: {
      entry: ['workshop', 'Ремонтный бокс'], hall: 'center', entryDepth: 7.1,
      left: [['parts', 'Запчасти']], right: [['office', 'Приём заказов']],
    },
  },
  'town-bank': {
    ground: {
      entry: ['lobby', 'Операционный зал'], entryDepth: 3.25, hall: 'center',
      left: [['office', 'Офис управляющего']], right: [['vault', 'Хранилище']],
    },
  },
  'town-rockstar': {
    ground: { entry: ['sales', 'Торговый зал'], entryDepth: 6.65, behind: [['fitting-room', 'Примерочная']] },
  },
  'town-dentist': {
    ground: { entry: ['reception', 'Приёмная'], behind: [['treatment', 'Лечебный кабинет'], ['sterilization', 'Стерилизация']] },
  },
  'town-starbrooks': {
    ground: { entry: ['dining', 'Гостевой зал'], entryDepth: 6.3, behind: [['prep', 'Кухня']] },
  },
  'town-zerizon': {
    ground: { entry: ['sales', 'Торговый зал'], entryDepth: 6.3, behind: [['repair', 'Сервис']] },
  },
  'town-library': {
    ground: { entry: ['stacks', 'Абонемент'], entryDepth: 5, behind: [['reading', 'Читальный зал']] },
  },
  'town-post-office': {
    ground: { entry: ['lobby', 'Операционный зал'], entryDepth: 5, behind: [['sorting', 'Сортировка']] },
  },
  'town-pet-adoption': {
    ground: { entry: ['reception', 'Приёмная'], behind: [['animals', 'Знакомство с питомцами'], ['care', 'Уход за питомцами']] },
  },
  'town-pet-hospital': {
    ground: { entry: ['reception', 'Ветеринарная приёмная'], entryDepth: 3.55, behind: [['surgery', 'Операционная']] },
    upper: { elevation: 3.7, entry: upperRoom('town-laundromat') },
  },
  'town-brick': {
    ground: { entry: ['dining', 'Зал The Brick'], entryDepth: 7, behind: [['kitchen', 'Кухня']] },
  },
  'town-apartments': {
    ground: { entry: ['lobby', 'Жилой холл'], hall: 'right', left: [['unit-01', 'Квартира 01'], ['unit-02', 'Квартира 02']] },
    upper: {
      elevation: 4.6, entry: ['landing', 'Верхний холл'], hall: 'right',
      left: [['unit-03', 'Квартира 03'], ['unit-04', 'Квартира 04']],
    },
  },
  'town-salon': {
    ground: { entry: ['chairs', 'Парикмахерский зал'], entryDepth: 6.5, behind: [['manicure', 'Маникюрный кабинет']] },
    upper: { elevation: 3.6, entry: upperRoom('town-club'), entryDepth: 8.5, behind: [['club-backstage', 'Гримёрная']] },
  },
  'town-arcade': {
    ground: { entry: ['games', 'Игровой зал'], entryDepth: 8.7, behind: [['service', 'Служебная комната']] },
    upper: { elevation: 3.6, entry: upperRoom('town-dessert'), entryDepth: 8.5, behind: [['dessert-prep', 'Кухня десертной']] },
  },
  'town-frank': {
    ground: {
      entry: ['sales-floor', 'Выставочный зал'], entryDepth: 8.1, hall: 'right',
      left: [['handover', 'Выдача автомобилей']],
    },
    upper: { elevation: 4.25, entry: ['landing', 'Верхний холл'], behind: [['sales-office', 'Отдел продаж']] },
  },
  'airport-terminal': {
    ground: {
      entry: ['airport-check-in', 'Регистрация'], entryDepth: 5.8,
      behind: [['airport-security', 'Досмотр'], ['airport-gate', 'Зал посадки']],
    },
  },
  'airport-hangar': {
    ground: { entry: ['bay', 'Стоянка авиатехники'], entryDepth: 10.8, behind: [['workshop', 'Мастерская']] },
  },
  stables: {
    ground: {
      entry: ['tack', 'Приёмная и сбруя'], hall: 'center',
      left: [['stall-1', 'Стойло 1'], ['stall-2', 'Стойло 2']],
      right: [['stall-3', 'Стойло 3'], ['stall-4', 'Стойло 4']],
    },
  },
};

type Area = { left: number; right: number; front: number; back: number };

const shell = 0.24;
const slab = 0.16;
const ground = 0.01;
const partition = 0.14;
const doorHeight = 2.4;

function createInterior(building: BlockBuilding): PublicInterior {
  if (building.id === motelId) return { building, rooms: motelRooms, parts: motelParts };
  const interior: PublicInterior = { building, rooms: [], parts: [] };
  const box = localBox(building);
  const area: Area = {
    left: -building.width / 2 + shell, right: building.width / 2 - shell,
    front: -building.depth / 2 + shell, back: building.depth / 2 - shell,
  };
  // За концом открытой створки нужна ширина персонажа для поворота.
  const entryClearance = Math.max(3.1, ...building.entrances
    .filter(entrance => !isVehicleEntrance(entrance.id))
    .map(entrance => entrance.width + 1.65));

  function add(kind: InteriorPart['kind'], x: number, y: number, z: number,
    width: number, height: number, depth: number, surface?: 'flat') {
    const bounds = box(x, y, z, width, height, depth);
    if (surface) bounds.surface = surface;
    interior.parts.push({ kind, bounds });
  }

  function cover(kind: 'floor' | 'finish', rect: Area, y: number, thickness: number) {
    function fill(left: number, right: number, front: number, back: number) {
      add(kind, (left + right) / 2, y - thickness, (front + back) / 2,
        right - left, thickness, back - front, kind === 'floor' ? 'flat' : undefined);
    }
    const { left, right, front, back } = rect;
    const { x, z, radius, elevation } = firePoleOpening;
    const atPole = building.id === firePole.buildingId && Math.abs(y - elevation) < 0.01
      && x - radius > left && x + radius < right && z - radius > front && z + radius < back;
    if (!atPole) return fill(left, right, front, back);

    fill(left, right, front, z - radius);
    fill(left, right, z + radius, back);
    const rows = 24;
    for (let i = 0; i < rows; i++) {
      const start = -radius + i * 2 * radius / rows;
      const end = -radius + (i + 1) * 2 * radius / rows;
      const middle = (start + end) / 2;
      const opening = Math.sqrt(radius ** 2 - middle ** 2);
      fill(left, x - opening, z + start, z + end);
      fill(x + opening, right, z + start, z + end);
    }
  }

  function room([suffix, label]: RoomSpec, rect: Area, y: number, ceiling: number, doorway?: WallBox) {
    const bounds = box((rect.left + rect.right) / 2, y, (rect.front + rect.back) / 2,
      rect.right - rect.left, ceiling - y, rect.back - rect.front);
    const id = suffix.startsWith('town-') || suffix.startsWith('airport-') ? suffix : `${building.id}-${suffix}`;
    interior.rooms.push({ id, label, bounds, doorway });
    cover('finish', { left: rect.left + 0.04, right: rect.right - 0.04,
      front: rect.front + 0.04, back: rect.back - 0.04 }, y + 0.007, 0.007);
  }

  function opening(axis: 'x' | 'z', along: number, start: number, end: number,
    y: number, ceiling: number, turn: number) {
    const middle = (start + end) / 2;
    const width = Math.min(2.15, end - start - 0.34);
    const jamb = (end - start - width) / 2;
    const crosswise = axis === 'x';
    function segment(kind: 'wall' | 'trim', at: number, base: number, span: number, height: number, thick = partition) {
      add(kind, crosswise ? at : along, base, crosswise ? along : at,
        crosswise ? span : thick, height, crosswise ? thick : span);
    }
    const lintel = y + doorHeight;
    segment('wall', start + jamb / 2, y, jamb, ceiling - y);
    segment('wall', end - jamb / 2, y, jamb, ceiling - y);
    segment('wall', middle, lintel, width, ceiling - lintel);
    segment('trim', middle, lintel - 0.015, width + 0.1, 0.255, partition + 0.035);
    const doorway = box(crosswise ? middle : along, lintel + 0.026, crosswise ? along : middle,
      width, 0.19, partition + 0.035);
    doorway.yaw += turn;
    return doorway;
  }

  function floor(plan: FloorPlan, rect: Area, y: number, ceiling: number, reserveBack = 0) {
    const { left, right, front, back } = rect;
    const defaultDepth = y === ground ? entryClearance : 2.7;
    const entryEnd = plan.behind || plan.left || plan.right
      ? front + Math.max(defaultDepth, plan.entryDepth ?? 0) : back;
    room(plan.entry, { left, right, front, back: entryEnd }, y, ceiling);
    const end = back - reserveBack;

    if (plan.behind) {
      const pitch = (end - entryEnd) / plan.behind.length;
      for (const [i, spec] of plan.behind.entries()) {
        const front = entryEnd + i * pitch;
        const doorway = opening('x', front, left, right, y, ceiling, 0);
        room(spec, { left, right, front, back: front + pitch }, y, ceiling, doorway);
      }
    }
    if (!plan.left && !plan.right) return;

    const span = right - left;
    const aisle = Math.min(3.4, span * 0.36);
    const hallLeft = plan.hall === 'left' ? left : plan.hall === 'right' ? right - aisle : (left + right - aisle) / 2;
    const hallRight = hallLeft + aisle;
    const wings = [
      { specs: plan.left, edge: hallLeft, outer: left, turn: -Math.PI / 2 },
      { specs: plan.right, edge: hallRight, outer: right, turn: Math.PI / 2 },
    ];
    for (const { specs, edge, outer, turn } of wings) {
      if (!specs) continue;
      const left = Math.min(edge, outer);
      const right = Math.max(edge, outer);
      const total = specs.reduce((sum, [, , share = 1]) => sum + share, 0);
      let front = entryEnd;
      for (const [i, spec] of specs.entries()) {
        const [, , share = 1] = spec;
        const lastRoom = i === specs.length - 1;
        const hasRearExit = lastRoom && spec[0] === plan.rearExitRoom;
        const roomBack = hasRearExit ? back : lastRoom ? end : front + (end - entryEnd) * share / total;
        const doorway = opening('z', edge, front, roomBack, y, ceiling, turn);
        add('wall', (left + right) / 2, y, front, right - left, ceiling - y, partition);
        if (lastRoom && reserveBack && !hasRearExit) {
          add('wall', (left + right) / 2, y, roomBack, right - left, ceiling - y, partition);
        }
        room(spec, { left, right, front, back: roomBack }, y, ceiling, doorway);
        front = roomBack;
      }
    }
  }

  function stairs(left: number, right: number, from: number, to: number, lower: number, upper: number,
    openBelow = false) {
    const width = right - left;
    const x = (left + right) / 2;
    const count = Math.ceil((upper - lower) / 0.18);
    const tread = (to - from) / count;
    for (let i = 0; i < count; i++) {
      const top = lower + (upper - lower) * (i + 1) / count;
      const base = openBelow ? top - 0.32 : lower;
      add('step', x, base, from + (i + 0.5) * tread, width, top - base, Math.abs(tread), 'flat');
    }
  }

  function upstairs(plan: BuildingPlan & { upper: NonNullable<BuildingPlan['upper']> }) {
    const { front, back, right } = area;
    const elevation = plan.upper.elevation;
    const stairWidth = building.width < 5 ? 1.8 : 2.05;
    const edge = right - stairWidth;
    const start = front + entryClearance;
    const end = back - 1.85;
    const wings = { ...area, right: edge };
    cover('floor', wings, elevation, slab);
    cover('floor', { ...area, left: edge, back: start }, elevation, slab);
    cover('floor', { ...area, left: edge, front: end }, elevation, slab);
    const inner = edge + 0.06;
    stairs(inner, right, start, end, ground, elevation);
    const school = building.id === 'town-school';
    add('wall', edge, ground, (start + end) / 2, 0.12, elevation + (school ? 0 : 0.9) - ground, end - start);
    if (school) add('guard', edge, elevation, (start + end) / 2, 0.12, 0.9, end - start);
    add('guard', (inner + right) / 2, elevation, start, right - inner, 0.9, 0.1);
    // Снизу игрок упирается в торец марша. Его поверхность уже есть у последней ступени.
    add('stairStop', (inner + right) / 2, ground, end - 0.06, right - inner, elevation - ground - 1, 0.12);

    floor(plan.ground, wings, ground, elevation - slab, 1.85);
    floor(plan.upper, wings, elevation, building.height, 1.85);
  }

  function tower() {
    const { left, right, front, back } = area;
    const start = front + 1.56;
    const end = back - 1.56;
    const levels = [ground, 3.1, 6.2, 11];
    for (let i = 0; i < levels.length - 1; i++) {
      const lower = levels[i];
      const upper = levels[i + 1];
      const middle = (lower + upper) / 2;
      cover('floor', { ...area, front: end }, middle, slab);
      cover('floor', { ...area, back: start }, upper, slab);
      stairs(left, -0.05, start, end, lower, middle, true);
      stairs(0.05, right, end, start, middle, upper, true);
    }
    const top = levels[levels.length - 1];
    // Верхнее помещение занимает левую сторону шахты над последним маршем.
    cover('floor', { ...area, right: -0.05, front: start }, top, slab);
    add('wall', 0, ground, (start + end) / 2, 0.1, top + 0.95 - ground, end - start);
    add('guard', 0, top, (end + back) / 2, 0.1, 0.95, back - end);
    room(['lobby', 'Холл вышки'], { ...area, back: start }, ground, levels[1] - slab);
    room(['dispatch', 'Диспетчерская'], { ...area, right: 0 }, top, building.height);
  }

  cover('floor', area, ground, 0.04);
  const plan = plans[building.id];
  if (building.id === 'airport-tower') tower();
  else if (plan.upper) upstairs({ ground: plan.ground, upper: plan.upper });
  else floor(plan.ground, area, ground, building.height);
  if (building.id === firePole.buildingId) {
    interior.parts.push({ kind: 'pole', bounds: firePole.pole },
      ...firePole.guards.map(bounds => ({ kind: 'poleGuard' as const, bounds })));
  }
  const auditorium = interior.rooms.find(({ id }) => id === schoolAuditoriumId);
  if (auditorium) interior.parts.push({ kind: 'floor', bounds: schoolStage(auditorium.bounds), color: schoolStageDeckColor });
  return interior;
}

export const publicInteriors = blockBuildings.map(createInterior);
export const publicInteriorWalls = publicInteriors.flatMap(({ parts }) => parts
  .filter(({ kind }) => kind !== 'finish' && kind !== 'trim')
  .map(({ bounds }) => bounds));
