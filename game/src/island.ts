import type { Pose } from './map';
import type { WallBox } from './structures';

// Схема M02, 718 × 530. Начало и направления осей заданы в M01.
// Проектная оценка. Ширина четырёх полос на схеме ещё не измерена.
const metresPerPixel = 1;

export function islandPoint(u: number, v: number) {
  return { x: (v - 243) * metresPerPixel, z: (u - 290) * metresPerPixel };
}

// Появление на подходе от перекрёстка, лицом к фонтану. Отступ выбран для G01.
export const islandSpawn: Pose = { x: 4, y: 0, z: -4, yaw: -Math.PI / 4 };

// Дом на острове D обращён входом к собственному причалу, без автомобильного подъезда.
export const isletHome = { id: 'islet-home', ...islandPoint(663, 218), yaw: 0 };

// Предварительные сечения по ориентирам M02. За обрезанными краями контур замкнут
// с запасом для крайних участков и продолжения Brookhaven Street.
type Section = [v: number, left: number, right: number];
const mainland: Section[] = [
  [-34, 268, 268], [-29, 159, 370], [-12, 86, 460], [16, 44, 519],
  [54, 24, 551], [98, 18, 563], [163, 20, 557], [224, 17, 565],
  [270, 22, 554], [310, 20, 547], [350, 16, 558], [412, 19, 562],
  [462, 31, 547], [498, 60, 519], [532, 128, 464], [552, 212, 370],
  [557, 283, 283],
];
const lake: Section[] = [
  [37, 347, 347], [46, 318, 368], [63, 306, 380], [82, 313, 374],
  [97, 333, 366], [105, 351, 351],
];
const islet: Section[] = [
  [181, 649, 649], [185, 632, 668], [197, 619, 678], [214, 614, 685],
  [234, 618, 680], [249, 631, 668], [254, 651, 651],
];

// Игровой предел выбран за обоими островами. Сами края картинки не являются стенами.
const min = islandPoint(-65, -115);
const max = islandPoint(775, 635);
export const islandBounds = { min, max };
const middleX = (min.x + max.x) / 2;
const middleZ = (min.z + max.z) / 2;
export const islandWalls: WallBox[] = [
  ...[min.x - 1, max.x + 1].map(x => ({
    x, z: middleZ, y: -1, width: 2, depth: max.z - min.z + 4, height: 10, yaw: 0,
  })),
  ...[min.z - 1, max.z + 1].map(z => ({
    x: middleX, z, y: -1, width: max.x - min.x + 4, depth: 2, height: 10, yaw: 0,
  })),
];

function section([v, left, right]: Section) {
  return { x: islandPoint(left, v).x, start: islandPoint(left, v).z, end: islandPoint(right, v).z };
}

type Span = ReturnType<typeof section>;
function slice(a: Span, b: Span, x: number) {
  const t = (x - a.x) / (b.x - a.x);
  return { x, start: a.start + (b.start - a.start) * t, end: a.end + (b.end - a.end) * t };
}

function at(rows: Span[], x: number) {
  const i = rows.findIndex(row => row.x >= x);
  if (i < 0 || x < rows[0].x) return undefined;
  return rows[i].x === x ? rows[i] : slice(rows[i - 1], rows[i], x);
}

const mainRows = mainland.map(section);
const lakeRows = lake.map(section);
const isletRows = islet.map(section);

export function islandSurface({ x, z }: Pick<Pose, 'x' | 'z'>) {
  if (!(x >= min.x && x <= max.x && z >= min.z && z <= max.z)) return 'outside';
  const small = at(isletRows, x);
  if (small && z >= small.start && z <= small.end) return 'islet';
  const main = at(mainRows, x);
  if (!main || z < main.start || z > main.end) return 'sea';
  const water = at(lakeRows, x);
  return water && z > water.start && z < water.end ? 'lake' : 'mainland';
}

// Общие вершины всех покрытий в одной плоскости Y=0. Сечение в начале
// и конце водоёма имеет нулевую ширину, поэтому берег сходится без разрыва.
export const islandRows = [...new Set([
  min.x, ...[...mainRows, ...lakeRows, ...isletRows].map(row => row.x), max.x,
])].sort((a, b) => a - b).map(x => ({
  x, main: at(mainRows, x), lake: at(lakeRows, x), islet: at(isletRows, x),
}));
