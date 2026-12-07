import type { House, Pose } from './map';

// Центр по горизонтали, нижняя грань по Y, размеры вдоль локальных осей.
export interface WallBox extends Pose {
  width: number;
  height: number;
  depth: number;
  surface?: 'flat' | 'slope' | 'ramp' | 'vehicle';
  // Изменение высоты наклонной опоры на метр вдоль мировых осей.
  incline?: { x: number; z: number };
  // Насколько подножие стекла выступает за границу крыши вдоль локальной Z.
  glass?: { front: number; rear: number };
}

// Пандус поднимается вдоль локальной +Z. Высокий торец стыкуется
// с перекрытием или обратным скатом, за стыком высоту задаёт сосед.
export function rampHeight(point: Pick<Pose, 'x' | 'z'>, ramp: WallBox) {
  const along = (point.x - ramp.x) * Math.sin(ramp.yaw) + (point.z - ramp.z) * Math.cos(ramp.yaw);
  const ratio = along / ramp.depth + 0.5;
  return ramp.y + (ratio > 1 + 1e-7 ? 0 : Math.max(0, ratio)) * ramp.height;
}

// Расстояние от подножия до края плоской вершины с каждой стороны.
export function slopeRun({ width, depth }: WallBox) {
  return Math.min(width, depth) / 3;
}

export function houseFloor({ x, y, z, yaw, width, depth }: House): WallBox {
  return { x, y: y - 0.04, z, yaw, width, depth, height: 0.05, surface: 'flat' };
}

export function roofProfile({ width, depth, height, roof }: House) {
  const fascia = Math.min(0.15, height * 0.08);
  const rise = Math.min(roof === 'hip' ? 1.2 : 1.7, width * 0.3, depth * 0.32);
  return { fascia, rise };
}

export function houseCeiling(house: House): WallBox {
  const { x, y, z, yaw, width, depth, height } = house;
  const { fascia, rise } = roofProfile(house);
  const overhang = Math.min(0.32, width * 0.08, depth * 0.08);
  return {
    x, y: y + height, z, yaw,
    width: width + 2 * overhang, depth: depth + 2 * overhang,
    // Сверху полёт ограничивает конёк с покрытием или труба, а не потолок комнаты.
    height: fascia + (house.roof === 'hip' ? rise * 1.35 + 0.065 : rise + 0.15),
  };
}

export function localBox({ x, y, z, yaw }: Pose) {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return (u: number, v: number, w: number, width: number, height: number, depth: number): WallBox => ({
    x: x + u * cos + w * sin, y: y + v, z: z - u * sin + w * cos,
    yaw, width, height, depth,
  });
}

function terraceOpening(house: House) {
  if (house.layout !== 'double') return undefined;
  const y = house.height / 2;
  return { x: -house.width / 2, y, z: -0.18 * house.depth,
    width: 2.16, height: Math.min(house.doorHeight, y - 0.16) };
}

export function homeTerrace(house: House) {
  const opening = terraceOpening(house);
  if (!opening) return undefined;
  const box = localBox(house);
  const extension = 2.65;
  const depth = 4.9;
  const z = opening.z - 0.12;
  const thickness = 0.22;
  const railHeight = 1.12;
  const slab = 0.24;
  const floor: WallBox = {
    ...box(opening.x + (house.wallThickness - extension) / 2, opening.y - slab, z,
      extension + house.wallThickness, slab, depth),
    surface: 'flat',
  };
  const rails = [box(opening.x - extension + thickness / 2, opening.y, z, thickness, railHeight, depth)];
  for (const side of [-1, 1]) {
    rails.push(box(opening.x - (extension - thickness) / 2, opening.y,
      z + side * (depth - thickness) / 2, extension - thickness, railHeight, thickness));
  }
  return { opening, floor, rails };
}

export function houseWalls(house: House): WallBox[] {
  const { width, height, depth, wallThickness, doorWidth, doorHeight } = house;
  const wall = localBox(house);
  const sideX = (width - wallThickness) / 2;
  const faceZ = (depth - wallThickness) / 2;
  const jambWidth = (width - doorWidth) / 2;
  const jambX = (width + doorWidth) / 4;

  const opening = terraceOpening(house);
  const interiorDepth = depth - 2 * wallThickness;
  const left = [wall(-sideX, 0, 0, wallThickness, opening?.y ?? height, interiorDepth)];
  if (opening) {
    const start = opening.z - opening.width / 2;
    const end = opening.z + opening.width / 2;
    const edge = interiorDepth / 2;
    const lintelY = opening.y + opening.height;
    left.push(
      wall(-sideX, opening.y, (start - edge) / 2, wallThickness, height - opening.y, start + edge),
      wall(-sideX, opening.y, (end + edge) / 2, wallThickness, height - opening.y, edge - end),
      wall(-sideX, lintelY, opening.z, wallThickness, height - lintelY, opening.width),
    );
  }
  return [
    ...left,
    wall(sideX, 0, 0, wallThickness, height, depth - 2 * wallThickness),
    wall(0, 0, faceZ, width, height, wallThickness),
    wall(-jambX, 0, -faceZ, jambWidth, height, wallThickness),
    wall(jambX, 0, -faceZ, jambWidth, height, wallThickness),
    wall(0, doorHeight, -faceZ, doorWidth, height - doorHeight, wallThickness),
  ];
}

export function houseLevels(house: House) {
  const slabs: WallBox[] = [];
  const steps: WallBox[] = [];
  const rails: WallBox[] = [];
  if (house.floors !== 2) return { slabs, steps, rails };

  const box = localBox(house);
  const width = house.width - 2 * house.wallThickness;
  const depth = house.depth - 2 * house.wallThickness;
  const rise = house.height / 2;
  const landing = 1.6;
  const run = depth - 2 * landing;
  const span = 2.2;
  const x = (width - span) / 2;
  const edge = x - span / 2;
  const thickness = 0.16;
  const base = rise - thickness;
  // Перекрытие огибает марш справа от входа. На обоих концах есть место для поворота.
  slabs.push(box(-span / 2, base, 0, width - span, thickness, depth));
  for (const side of [-1, 1]) {
    slabs.push(box(x, base, side * (depth - landing) / 2, span, thickness, landing));
  }
  rails.push(box(edge, rise, 0, 0.1, 0.9, run),
    box(x, rise, -run / 2, span, 0.9, 0.1));

  const count = Math.ceil(rise / 0.2);
  const tread = run / count;
  // Снизу торец марша сплошной. На последних ступенях ноги уже выше преграды.
  rails.push(box(x, 0, run / 2 - 0.05, span, rise - 1, 0.1));
  for (let i = 0; i < count; i++) {
    const z = -run / 2 + (i + 0.5) * tread;
    const top = rise * (i + 1) / count;
    steps.push(box(x, 0, z, span, top, tread));
    rails.push(box(edge, 0, z, 0.1, top + 0.45, tread));
  }
  for (const floor of [...slabs, ...steps]) floor.surface = 'flat';
  return { slabs, steps, rails };
}
