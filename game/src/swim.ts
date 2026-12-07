import { segmentFraction, walk } from './collision';
import { islandRows, islandSurface } from './island';
import { parkPoolBounds, parkWaterAt } from './park';
import type { WallBox } from './structures';

type Walker = ReturnType<typeof walk> & { swimming: boolean };
export const walkSpeed = 4;

export function walkAndSwim(
  from: Walker, moveX: number, moveZ: number, walls: readonly WallBox[], surfaces: readonly WallBox[], seconds: number,
  landSpeed = walkSpeed,
) {
  const count = Math.max(1, Math.ceil(seconds * 60));
  const dt = seconds / count;
  let position = from;
  for (let i = 0; i < count; i++) {
    const distance = (position.swimming ? 3.2 : landSpeed) * dt;
    const next = walk(position, distance * moveX, distance * moveZ, walls, surfaces, dt);
    const water = next.grounded && atWaterLevel(next);
    position = { ...next, swimming: water };
  }
  return position;
}

export function atWaterLevel(point: Pick<Walker, 'x' | 'y' | 'z'>) {
  // Вода и берег лежат в одной плоскости. Любая опора выше неё остаётся проходимой пешком.
  if (point.y !== 0) return false;
  const surface = islandSurface(point);
  return surface === 'lake' || surface === 'sea' || parkWaterAt(point);
}

export function canDriveOnIsland(body: WallBox) {
  const y = body.y + body.height / 2;
  const sin = Math.sin(body.yaw);
  const cos = Math.cos(body.yaw);
  const corners = [-body.width / 2, body.width / 2].flatMap(side => [-body.depth / 2, body.depth / 2].map(end => ({
    x: body.x + side * cos + end * sin,
    z: body.z - side * sin + end * cos,
  })));
  if (corners.some(corner => {
    const surface = islandSurface(corner);
    return surface !== 'mainland' && surface !== 'islet';
  })) return false;

  // Даже если четыре угла сухие, изгиб берега может проходить прямо под кузовом.
  const left = Math.min(...corners.map(corner => corner.x));
  const right = Math.max(...corners.map(corner => corner.x));
  const pool = parkPoolBounds;
  if (right > pool.minX && left < pool.maxX
    && Math.max(...corners.map(corner => corner.z)) > pool.minZ
    && Math.min(...corners.map(corner => corner.z)) < pool.maxZ) return false;
  for (let i = 1; i < islandRows.length; i++) {
    const previous = islandRows[i - 1];
    const next = islandRows[i];
    if (next.x < left || previous.x > right) continue;
    for (const region of ['main', 'lake', 'islet'] as const) {
      const a = previous[region];
      const b = next[region];
      if (!a || !b) continue;
      for (const edge of ['start', 'end'] as const) {
        if (segmentFraction({ x: a.x, y, z: a[edge] }, { x: b.x, y, z: b[edge] }, [body]) < 1) return false;
      }
    }
  }
  return true;
}
