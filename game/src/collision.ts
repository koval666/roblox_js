import { rampHeight, slopeRun, type WallBox } from './structures';

type Point = Pick<WallBox, 'x' | 'y' | 'z'>;

export const playerRadius = 0.6;
export const playerHeight = 2.1;
const epsilon = 1e-7;
const stepHeight = 0.2;
// Уровни декоративных покрытий и пола отличаются на 1–2 сантиметра.
const clearance = 0.02;
const gravity = 18;

function elevation(point: Point, wall: WallBox) {
  return wall.incline ? (point.x - wall.x) * wall.incline.x + (point.z - wall.z) * wall.incline.z : 0;
}

// Полусумма сторон ограничивает проекцию повёрнутого прямоугольника на любую ось.
// Учитываем весь путь, чтобы длинный шаг не пропустил тонкую стену.
function nearby(point: Point, box: WallBox, reach: number) {
  const bound = (box.width + box.depth) / 2 + reach;
  return Math.abs(point.x - box.x) <= bound && Math.abs(point.z - box.z) <= bound;
}

// Переносим отрезок в систему стены и пересекаем интервалы по трём осям.
// Расширение границ на полуширину тела позволяет проверять весь путь его центра.
function firstHit(
  from: Point, dx: number, dy: number, dz: number, walls: readonly WallBox[],
  radius: number, halfHeight: number, walking = false,
) {
  let fraction = 1;
  let normalX = 0;
  let normalZ = 0;
  const reach = Math.max(Math.abs(dx), Math.abs(dz)) + 2 * radius + epsilon;
  for (const wall of walls) {
    if (!wall.glass && !nearby(from, wall, reach)) continue;
    let padding = radius;
    if (walking && wall.surface) {
      const feet = from.y - halfHeight - clearance;
      // Опору под ногами обрабатывает supportHeight. У края верхней площадки
      // сужаем зазор к ногам, чтобы можно было пройти последние ступени.
      if (wall.surface === 'vehicle') {
        if (wall.y + wall.height + elevation(from, wall) <= feet + epsilon) continue;
        // При сходе с края можно упасть ближе к кузову, чем радиус героя.
        // Разрешаем отойти, сохраняя запрет на движение внутрь.
        padding = Math.max(0, -edgeDistance(from, wall) - epsilon);
        if (!wall.glass) padding = Math.min(radius, padding);
      } else if (wall.surface === 'ramp') {
        if (rampHeight(from, wall) <= feet + stepHeight + epsilon) continue;
      } else {
        if (wall.y <= feet + epsilon || wall.y + wall.height <= feet + stepHeight + epsilon) continue;
        padding = Math.min(radius, wall.y - feet);
      }
    }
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
    function clip(start: number, delta: number, extent: number, axisX: number, axisZ: number, back = extent) {
      const inset = taper * (from.y - halfHeight - wall.y);
      return plane(start + inset - extent, delta + taper * dy, axisX, axisZ)
        && plane(-start + inset - back, -delta + taper * dy, -axisX, -axisZ);
    }

    // У пандуса одна наклонная грань. Луч камеры касается её на той же
    // высоте, на которой стоят ноги, в том числе после поворота пандуса.
    if (wall.surface === 'ramp') {
      const grade = wall.height / wall.depth;
      const run = x * sin + z * cos + wall.depth / 2 + padding;
      if (!plane(from.y - halfHeight - wall.y - grade * run, dy - grade * (dx * sin + dz * cos), -sin, -cos)) continue;
    }
    const startY = from.y - elevation(from, wall);
    const deltaY = wall.incline ? dy - dx * wall.incline.x - dz * wall.incline.z : dy;
    const bottom = startY - halfHeight - (walking && wall.surface === 'vehicle' ? clearance : 0);
    const glass = walking && wall.glass;
    const front = glass ? Math.min(padding, glass.front) : padding;
    const rear = glass ? Math.min(padding, glass.rear) : padding;
    if (!plane(wall.y - startY - halfHeight, -deltaY, 0, 0)
      || !plane(bottom - wall.y - wall.height, deltaY, 0, 0)
      || !clip(x * cos - z * sin, dx * cos - dz * sin, wall.width / 2 + Math.min(radius, padding), cos, -sin)
      || !clip(x * sin + z * cos, dx * sin + dz * cos, wall.depth / 2 + front, sin, cos, wall.depth / 2 + rear)) continue;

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

function edgeDistance(point: Point, wall: WallBox) {
  const x = point.x - wall.x;
  const z = point.z - wall.z;
  const cos = Math.cos(wall.yaw);
  const sin = Math.sin(wall.yaw);
  return Math.min(wall.width / 2 - Math.abs(x * cos - z * sin),
    wall.depth / 2 - Math.abs(x * sin + z * cos));
}

// Из всех опор под ногами доступна самая высокая в пределах одной ступени.
// Этаж над головой остаётся потолком, пока герой не поднялся по лестнице.
export function supportHeight(point: Point, surfaces: readonly WallBox[], ground = 0, previous?: Point) {
  let floor = ground;
  for (const surface of surfaces) {
    if (!nearby(point, surface, epsilon)) continue;
    const edge = edgeDistance(point, surface);
    if (edge < -epsilon) continue;
    const ratio = surface.surface === 'slope' ? Math.min(1, edge / slopeRun(surface)) : 1;
    const top = (surface.surface === 'ramp' ? rampHeight(point, surface) : surface.y + surface.height * ratio)
      + elevation(point, surface);
    // На кузов надо запрыгнуть на полную высоту. Уже стоя на нём,
    // можно идти вверх по наклонной плоскости капота или крыши.
    const rise = surface.surface !== 'vehicle' ? stepHeight
      : previous && edgeDistance(previous, surface) >= -epsilon
        ? Math.max(0, elevation(point, surface) - elevation(previous, surface)) : 0;
    if (top <= point.y + rise + epsilon) floor = Math.max(floor, top);
  }
  return floor;
}

type Walker = Point & { verticalSpeed?: number; grounded?: boolean };

export function walk(from: Walker, dx: number, dz: number, walls: readonly WallBox[], surfaces: readonly WallBox[], seconds = 0, ground = 0) {
  // Даже за длинный шаг не пропускаем промежуточные ступени и вершину прыжка.
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12), Math.ceil(seconds * 60));
  if (count > 1) {
    // Скольжение вдоль стен меняет направление, но не увеличивает длину пути.
    const reach = Math.hypot(dx, dz) + 2 * playerRadius + 3 * count * epsilon;
    walls = walls.filter(wall => wall.glass || nearby(from, wall, reach));
    surfaces = surfaces.filter(surface => nearby(from, surface, reach));
  }
  const dt = seconds / count;
  let { verticalSpeed = 0, grounded = true } = from;
  let position = from;
  for (let i = 0; i < count; i++) {
    const previous = position;
    const next = movePlayer(position, dx / count, dz / count, walls);
    position = { ...next, y: position.y };
    let floor = supportHeight(position, surfaces, ground, grounded ? previous : undefined);
    let ceiling = Infinity;
    for (const wall of walls) {
      if (!nearby(position, wall, 2 * playerRadius)) continue;
      const bottom = wall.y + elevation(position, wall);
      const top = bottom + wall.height;
      const above = bottom >= position.y + playerHeight - epsilon;
      // На низкое препятствие можно запрыгнуть. При спуске нельзя провалиться
      // внутрь него, даже если над ним осталась только часть тела.
      const below = !wall.surface && top > floor && top <= position.y + clearance;
      if (!(above || below) || edgeDistance(position, wall) <= -playerRadius + epsilon) continue;
      if (above) ceiling = Math.min(ceiling, bottom - playerHeight);
      if (below) floor = top;
    }
    if (grounded && position.y - floor <= stepHeight + epsilon) {
      position.y = floor;
      continue;
    }
    grounded = false;
    position.y += (verticalSpeed - gravity * dt / 2) * dt;
    verticalSpeed -= gravity * dt;
    if (position.y >= ceiling) {
      position.y = ceiling;
      verticalSpeed = 0;
    }
    if (position.y <= floor + epsilon) {
      position.y = floor;
      if (verticalSpeed <= 0) {
        verticalSpeed = 0;
        grounded = true;
      }
    }
  }
  return { x: position.x, y: position.y, z: position.z, verticalSpeed, grounded };
}
