import { playerRadius } from './collision';
import type { World } from './game';
import type { WallBox } from './structures';
import { ambulance, vehiclePoint, type Vehicle } from './vehicles';

function carSteps(car: Vehicle) {
  const { width, depth, height, cabin } = car.model;
  const { beltHeight, frontBase, rearBase, frontRoof, rearRoof } = cabin;
  const cos = Math.cos(car.yaw);
  const sin = Math.sin(car.yaw);
  const forward = Math.tan(car.pitch);
  const side = Math.tan(car.roll) / Math.cos(car.pitch);
  const incline = { x: side * cos + forward * sin, z: -side * sin + forward * cos };
  function deck(y: number, z: number, w: number, d: number, h: number): WallBox {
    const center = vehiclePoint(car, 0, y, z);
    return {
      ...center, y: center.y - h, width: w * Math.cos(car.roll), depth: d * Math.cos(car.pitch),
      height: h, surface: 'vehicle', incline,
    };
  }
  const body = deck(beltHeight, 0, width, depth, beltHeight);
  if (car.model === ambulance) {
    // На скорой между капотом и высокой крышей есть отдельная ступень кабины.
    const cab = deck(1.86, 1.45, 1.92, 1.06, 1.86 - beltHeight);
    const box = deck(2.46, -0.71, 2.1, 3.26, 2.46 - beltHeight);
    cab.glass = box.glass = { front: 0, rear: 0 };
    return { decks: [body, cab, box], slopes: [] };
  }
  const roof = deck(height, (frontRoof + rearRoof) / 2, width * cabin.roofWidth,
    frontRoof - rearRoof, height - beltHeight);
  // При спуске с крыши ноги остаются на стекле. Вверх по нему пройти
  // нельзя: пока ноги ниже крыши, движение внутрь ограничивает кабина.
  function glass(base: number, top: number): WallBox {
    const low = vehiclePoint(car, 0, beltHeight, base);
    const high = vehiclePoint(car, 0, height, top);
    const run = (high.x - low.x) * sin + (high.z - low.z) * cos;
    return {
      x: (low.x + high.x) / 2, z: (low.z + high.z) / 2, y: low.y,
      yaw: car.yaw + (base > top ? Math.PI : 0), width: roof.width,
      depth: Math.max(0, Math.sign(top - base) * run), height: high.y - low.y,
      surface: 'ramp', incline: { x: side * cos, z: -side * sin },
    };
  }
  const front = glass(frontBase, frontRoof);
  const rear = glass(rearBase, rearRoof);
  roof.glass = { front: front.depth, rear: rear.depth };
  return { decks: [body, roof], slopes: [front, rear] };
}

// Только пешком и только в пределах шага. У камеры и водителя остаётся
// цельная граница кузова, в том числе при перестановке автомобиля.
export function walkingObstacles(world: Pick<World, 'player' | 'vehicles' | 'walls' | 'surfaces'>, distance: number) {
  const { player, vehicles } = world;
  const nearby = vehicles.filter(car => {
    const { width, depth } = car.model;
    const shift = car.model.height * Math.hypot(Math.sin(car.pitch), Math.sin(car.roll));
    const reach = Math.hypot(width / 2 + playerRadius, depth / 2 + playerRadius) + distance + shift;
    return Math.hypot(car.x - player.x, car.z - player.z) <= reach;
  });
  if (!nearby.length) return world;
  const walls = world.walls.filter(wall => !nearby.some(car => car.collider === wall));
  const surfaces = [...world.surfaces];
  for (const car of nearby) {
    const { decks, slopes } = carSteps(car);
    walls.push(...decks);
    surfaces.push(...decks);
    for (const slope of slopes) if (slope.depth > 0) surfaces.push(slope);
  }
  return { walls, surfaces };
}
