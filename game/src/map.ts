import street from './street.json';

// Метры, начало в центре основания. Угол вокруг Y в радианах, от +Z к +X.
export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

interface MapBox extends Pose {
  id: string;
  width: number;
  height: number;
  depth: number;
  color: string;
}

export interface House extends MapBox {
  type: 'house';
  layout?: 'single' | 'double' | 'garage';
  floors?: 1 | 2;
  roof?: 'gable' | 'hip';
  wallThickness: number;
  // Проём по центру фасада со стороны локальной оси −Z.
  doorWidth: number;
  doorHeight: number;
}

export type MapObject = House
  | (MapBox & { type: 'slope' })
  | (MapBox & { type: 'road' })
  | (MapBox & { type: 'sidewalk'; roadId: string });

export interface GameMap {
  spawn: Pose;
  objects: MapObject[];
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${path}: ожидался объект`);
  }
  return value as Record<string, unknown>;
}

function identifier(value: unknown, path: string) {
  if (typeof value !== 'string' || !value.trim() || value.trim() !== value) {
    throw new Error(`${path}: нужен непустой ID без пробелов по краям`);
  }
  return value;
}

function finite(value: unknown, path: string) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${path}: ожидалось конечное число`);
  }
  return value;
}

function pose(data: Record<string, unknown>, path: string): Pose {
  return {
    x: finite(data.x, `${path}.x`),
    y: finite(data.y, `${path}.y`),
    z: finite(data.z, `${path}.z`),
    yaw: finite(data.yaw, `${path}.yaw`),
  };
}

function mapObject(value: unknown, index: number): MapObject {
  const path = `objects[${index}]`;
  const data = record(value, path);
  const id = identifier(data.id, `${path}.id`);
  function size(key: string) {
    const n = finite(data[key], `${id}.${key}`);
    if (n <= 0) throw new Error(`${id}.${key}: размер должен быть больше нуля`);
    return n;
  }
  const { color, type } = data;
  if (type !== 'road' && type !== 'sidewalk' && type !== 'house' && type !== 'slope') {
    throw new Error(`${id}: неизвестный тип объекта ${String(type)}`);
  }
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) {
    throw new Error(`${id}.color: ожидался цвет #RRGGBB`);
  }
  const box = {
    id, ...pose(data, id), color,
    width: size('width'), height: size('height'), depth: size('depth'),
  };
  switch (type) {
    case 'slope':
      if (box.height > Math.min(box.width, box.depth) / 3) {
        throw new Error(`${id}.height: слишком крутой склон`);
      }
      return { ...box, type };
    case 'road':
      return { ...box, type };
    case 'sidewalk':
      return { ...box, type, roadId: identifier(data.roadId, `${id}.roadId`) };
    case 'house': {
      const roof = data.roof;
      if (roof !== undefined && roof !== 'gable' && roof !== 'hip') {
        throw new Error(`${id}.roof: ожидалась двускатная (gable) или вальмовая (hip) крыша`);
      }
      const wallThickness = size('wallThickness');
      const doorWidth = size('doorWidth');
      const doorHeight = size('doorHeight');
      if (2 * wallThickness >= Math.min(box.width, box.depth)) {
        throw new Error(`${id}.wallThickness: стены не оставляют места для комнаты`);
      }
      if (doorWidth >= box.width - 2 * wallThickness || doorHeight >= box.height) {
        throw new Error(`${id}: дверной проём не помещается в фасад`);
      }
      const floors = data.floors;
      if (floors !== undefined && floors !== 1 && floors !== 2) {
        throw new Error(`${id}.floors: ожидался один или два этажа`);
      }
      if (floors === 2 && (box.height / 2 < Math.max(2.8, doorHeight + 0.2)
        || box.width - 2 * wallThickness < doorWidth + 4.6
        || box.depth - 2 * wallThickness < 3.2 + box.height / 2)) {
        throw new Error(`${id}.floors: недостаточно места для лестницы и площадок`);
      }
      return { ...box, type, wallThickness, doorWidth, doorHeight, roof, floors };
    }
  }
}

export function loadMap(source: unknown = street): GameMap {
  const data = record(source, 'Карта');
  const spawn = pose(record(data.spawn, 'spawn'), 'spawn');
  if (!Array.isArray(data.objects)) throw new Error('objects: ожидался массив');
  const objects = data.objects.map(mapObject);
  const byId = new Map<string, MapObject>();
  for (const object of objects) {
    if (byId.has(object.id)) throw new Error(`Повтор ID: ${object.id}`);
    byId.set(object.id, object);
  }
  // Дорога может быть описана после тротуара.
  for (const object of objects) {
    if (object.type === 'sidewalk' && byId.get(object.roadId)?.type !== 'road') {
      throw new Error(`${object.id}.roadId: не найдена дорога ${object.roadId}`);
    }
  }
  return { spawn, objects };
}
