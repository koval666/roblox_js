import type { House, Pose } from './map';
import { localBox, type WallBox } from './structures';

// Варианты застройки выбраны для нашей версии. Номера спорных участков — из M02.
const garages = new Set(['plot-02', 'plot-05', 'plot-09', 'plot-11', 'plot-14', 'plot-16', 'woods-plot']);
const upstairs = new Set(['plot-01', 'plot-03', 'plot-07', 'plot-10', 'plot-13', 'plot-15', 'plot-18', 'lake-plot']);

export function residentialHomes(plots: readonly (Omit<Pose, 'y'> & { id: string })[]) {
  return plots.map(({ id, x, z, yaw }) =>
    createHome(id, { x, y: 0, z, yaw }, garages.has(id) ? 'garage' : upstairs.has(id) ? 2 : 1));
}

export function createHome(id: string, pose: Pose, plan: 1 | 2 | 'garage'): House {
  const floors = plan === 2 ? 2 : 1;
  return {
    ...pose, id, type: 'house', floors,
    wallThickness: 0.2, doorWidth: 2, doorHeight: 2.6,
    ...(floors === 1
      ? { layout: plan === 'garage' ? 'garage' : 'single', width: 10, depth: 8, height: 3.5, roof: 'gable',
          color: plan === 'garage' ? '#9CD1C6' : '#FFBD8C' }
      : { layout: 'double', width: 12, depth: 9, height: 6.6, roof: 'hip', color: '#EACCA4' }),
  };
}

// Наружные стены с входом, окна и лестница общие с домами учебной улицы.
export function homePartitions(house: House): WallBox[] {
  if (!house.layout) return [];
  const box = localBox(house);
  const walls: WallBox[] = [];
  const back = house.depth / 2 - house.wallThickness;
  const left = -house.width / 2 + house.wallThickness;
  const thickness = 0.14;
  const hallEdge = 1.75;
  const rise = house.height / (house.floors ?? 1);

  // Продольная перегородка с открытым проходом и перемычкой.
  function partition(x: number, y: number, start: number, end: number, opening: number) {
    const middle = (start + end) / 2;
    const side = (end - start - opening) / 2;
    walls.push(
      box(x, y, start + side / 2, thickness, rise, side),
      box(x, y, end - side / 2, thickness, rise, side),
      box(x, y + house.doorHeight, middle, thickness, rise - house.doorHeight, opening),
    );
  }

  partition(-hallEdge, 0, -back, back, 2.4);
  if (house.layout !== 'double') {
    // Справа от входа на стене остаётся место для выключателя и светильника.
    partition(2.1, 0, -back, back, 2.4);
  } else {
    // По H3 кухня слева, справа от входа оставляем открытый путь на лестницу.
    // Наверху из холла два отдельных прохода. Поперечная стена за боковым окном.
    const split = 1.15;
    partition(-hallEdge, rise, -back, split, 2);
    partition(-hallEdge, rise, split, back, 2);
    const width = -hallEdge - thickness / 2 - left;
    walls.push(box(left + width / 2, rise, split, width, rise, thickness));
  }
  return walls;
}

// Гараж пристроен справа, со свободным въездом со стороны фасада.
export function garageParts(house: House): WallBox[] {
  if (house.layout !== 'garage') return [];
  const box = localBox(house);
  const x = house.width / 2 + 2.8;
  return [
    box(x + 2.7, 0, 0, 0.2, 3.15, 8),
    box(x - 0.1, 0, 3.9, 5.4, 3.15, 0.2),
    box(x - 0.1, 2.85, -3.9, 5.4, 0.3, 0.2),
    box(x, 3.15, 0, 5.6, 0.18, 8.35),
    { ...box(x, -0.04, -1.5, 5.6, 0.05, 11), surface: 'flat' },
  ];
}
