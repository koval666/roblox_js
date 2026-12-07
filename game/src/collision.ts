import { slopeRun, type WallBox } from './structures';

type Point = Pick<WallBox, 'x' | 'y' | 'z'>;

export const playerRadius = 0.6;
export const playerHeight = 2.1;
const epsilon = 1e-7;

// Переносим отрезок в систему стены и пересекаем интервалы по трём осям.
// Расширение границ на полуширину тела позволяет проверять весь путь его центра.
function firstHit(
  from: Point, dx: number, dy: number, dz: number, walls: readonly WallBox[],
  radius: number, halfHeight: number, walking = false,
) {
  let fraction = 1;
  let normalX = 0;
  let normalZ = 0;
  for (const wall of walls) {
    if (walking && wall.surface) continue;
    const cos = Math.cos(wall.yaw);
    const sin = Math.sin(wall.yaw);
    const x = from.x - wall.x;
    const z = from.z - wall.z;
    let enter = -Infinity;
    let exit = fraction;
    let nx = 0;
    let nz = 0;
    function plane(start: number, delta: number, axisX: number, axisZ: number) {
      if (Math.abs(delta) < epsilon) return start < 0;
      const fraction = -start / delta;
      if (delta > 0) exit = Math.min(exit, fraction);
      else if (fraction > enter) {
        enter = fraction;
        nx = axisX;
        nz = axisZ;
      }
      return enter < exit && exit > 0;
    }
    // Горизонтальное сечение холма сужается с высотой. Камера учитывает те же скаты.
    const taper = wall.surface === 'slope' ? slopeRun(wall) / wall.height : 0;
    function clip(start: number, delta: number, extent: number, axisX: number, axisZ: number) {
      const inset = taper * (from.y - halfHeight - wall.y);
      return plane(start + inset - extent, delta + taper * dy, axisX, axisZ)
        && plane(-start + inset - extent, -delta + taper * dy, -axisX, -axisZ);
    }

    if (!plane(wall.y - from.y - halfHeight, -dy, 0, 0)
      || !plane(from.y - wall.y - wall.height - halfHeight, dy, 0, 0)
      || !clip(x * cos - z * sin, dx * cos - dz * sin, wall.width / 2 + radius, cos, -sin)
      || !clip(x * sin + z * cos, dx * sin + dz * cos, wall.depth / 2 + radius, sin, cos)) continue;

    fraction = Math.max(0, enter);
    normalX = nx;
    normalZ = nz;
  }
  return { fraction, normalX, normalZ };
}

// Доля свободного отрезка до ближайшего препятствия. Для луча видимости запас не нужен.
export function segmentFraction(from: Point, to: Point, walls: readonly WallBox[], padding = 0) {
  return firstHit(from, to.x - from.x, to.y - from.y, to.z - from.z, walls, padding, padding).fraction;
}

export function movePlayer(from: Point, dx: number, dz: number, walls: readonly WallBox[]) {
  // Уровень декоративных покрытий улицы и пола отличается на 1–2 сантиметра.
  const clearance = 0.02;
  const halfHeight = (playerHeight - clearance) / 2;
  const center = { x: from.x, y: from.y + clearance + halfHeight, z: from.z };
  // После касания проецируем остаток шага на стену и снова проверяем путь до угла.
  for (let i = 0; i < 3 && Math.hypot(dx, dz) > epsilon; i++) {
    const { fraction, normalX, normalZ } = firstHit(center, dx, 0, dz, walls, playerRadius, halfHeight, true);
    center.x += dx * fraction;
    center.z += dz * fraction;
    if (fraction === 1) break;
    const inward = dx * normalX + dz * normalZ;
    center.x += normalX * epsilon;
    center.z += normalZ * epsilon;
    dx = (dx - inward * normalX) * (1 - fraction);
    dz = (dz - inward * normalZ) * (1 - fraction);
  }
  return { x: center.x, z: center.z };
}

// Из всех опор под ногами доступна самая высокая в пределах одной ступени.
// Этаж над головой остаётся потолком, пока герой не поднялся по лестнице.
export function supportHeight(point: Point, surfaces: readonly WallBox[]) {
  let floor = 0;
  for (const surface of surfaces) {
    const x = point.x - surface.x;
    const z = point.z - surface.z;
    const cos = Math.cos(surface.yaw);
    const sin = Math.sin(surface.yaw);
    const edge = Math.min(surface.width / 2 - Math.abs(x * cos - z * sin),
      surface.depth / 2 - Math.abs(x * sin + z * cos));
    if (edge < -epsilon) continue;
    const ratio = surface.surface === 'slope' ? Math.min(1, edge / slopeRun(surface)) : 1;
    const top = surface.y + surface.height * ratio;
    if (top <= point.y + 0.2 + epsilon) floor = Math.max(floor, top);
  }
  return floor;
}

export function walk(from: Point, dx: number, dz: number, walls: readonly WallBox[], surfaces: readonly WallBox[]) {
  // Даже за длинный шаг не пропускаем промежуточные ступени.
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
  let position = from;
  for (let i = 0; i < count; i++) {
    const next = movePlayer(position, dx / count, dz / count, walls);
    position = { ...next, y: supportHeight({ ...next, y: position.y }, surfaces) };
  }
  return position;
}
