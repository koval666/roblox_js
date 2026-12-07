import { supportHeight } from './collision';
import { islandPoint } from './island';
import type { MapObject } from './map';
import type { WallBox } from './structures';

type Slope = Extract<MapObject, { type: 'slope' }>;

// Метка C привязана к схеме M02. Размеры и высоты — проектные.
// Скаты спускаются до общего уровня острова, на пересечении виден верхний.
export const terrainSlopes: Slope[] = [
  {
    id: 'mountain', type: 'slope', ...islandPoint(440, 100), y: 0, yaw: 0.15,
    width: 58, depth: 62, height: 18, color: '#72AD55',
  },
  {
    id: 'mountain-ridge', type: 'slope', x: -153, z: 174, y: 0, yaw: -0.46,
    width: 36, depth: 44, height: 10, color: '#679D53',
  },
  {
    id: 'mountain-foot', type: 'slope', x: -133, z: 121, y: 0, yaw: 0.26,
    width: 34, depth: 42, height: 6, color: '#7DC159',
  },
  {
    id: 'woods', type: 'slope', x: 126, z: -219, y: 0, yaw: -0.19,
    width: 52, depth: 48, height: 5, color: '#72B354',
  },
];

const beach = islandPoint(560, 412);

// У F песчаная полоса расширяется в сторону суши. Точные границы неизвестны.
export function beachWidth(x: number) {
  return 6 + 20 * Math.max(0, 1 - Math.abs(x - beach.x) / 48);
}

const slopes = terrainSlopes.map(slope => ({ ...slope, surface: 'slope' as const }));

// Опушки и просеки заданы в метрах. Оставляем свободными площадки B, E,
// подходы к воде и коридор от конца верхней дороги к вершине.
const trees = [
  // Гора
  [-171, 132], [-167, 156], [-159, 140], [-155, 128], [-152, 159], [-150, 168],
  [-145, 116], [-143, 138], [-140, 164], [-135, 127], [-128, 113], [-124, 135],
  [-120, 156], [-123, 170], [-130, 176], [-148, 184], [-160, 176], [-169, 181],
  // Озеро
  [-209, 29], [-202, 21], [-189, 12], [-174, 8], [-212, 76], [-206, 83],
  [-193, 94], [-188, 101], [-175, 96], [-161, 92], [-150, 88], [-134, 73],
  // Лес
  [88, -217], [95, -231], [101, -251], [107, -226], [110, -213], [112, -194],
  [116, -246], [119, -237], [124, -204], [125, -220], [129, -257], [135, -237],
  [137, -209], [138, -227], [143, -193], [149, -251], [150, -220], [154, -203],
  [159, -240], [163, -231], [166, -254], [169, -208], [171, -222], [172, -193],
  [202, -248], [205, -228], [209, -239], [211, -215], [218, -223], [221, -205],
  // Остров D. Открытый вид на дверь с причала и свободный берег для высадки.
  [-38, 340], [-42, 346], [-34, 354], [-49, 360], [-39, 374], [-30, 387],
  [-17, 386], [-11, 369], [-5, 373], [-2, 352], [-14, 339], [-17, 347],
];

export const trunk = { diameter: 0.64, height: 4 };

export const terrainWalls: WallBox[] = trees.map(([x, z], i) => {
  const scale = 0.9 + (i * 7 % 11) * 0.05;
  const ground = supportHeight({ x, z, y: Infinity }, slopes);
  // Основание немного утоплено, чтобы ствол касался ската по всей ширине.
  return {
    x, z, y: ground - 0.45 * scale, yaw: 0,
    width: trunk.diameter * scale, depth: trunk.diameter * scale, height: trunk.height * scale,
  };
});
