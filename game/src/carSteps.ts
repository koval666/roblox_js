import { playerRadius } from './collision';
import type { World } from './game';
import { localBox, type WallBox } from './structures';
import type { Vehicle } from './vehicles';

function carSteps(car: Vehicle) {
  const { width, depth, height, cabin } = car.model;
  const { beltHeight, frontBase, rearBase, frontRoof, rearRoof } = cabin;
  const box = localBox(car);
  const body = box(0, 0, 0, width, beltHeight, depth);
  const roof = box(0, beltHeight, (frontRoof + rearRoof) / 2, width * cabin.roofWidth,
    height - beltHeight, frontRoof - rearRoof);
  roof.glass = { front: frontBase - frontRoof, rear: rearRoof - rearBase };
  body.surface = roof.surface = 'vehicle';
  // При спуске с крыши ноги остаются на стекле. Вверх по нему пройти
  // нельзя: пока ноги ниже крыши, движение внутрь ограничивает кабина.
  function glass(base: number, top: number): WallBox {
    const slope = box(0, beltHeight, (base + top) / 2, roof.width, roof.height, Math.abs(top - base));
    if (base > top) slope.yaw += Math.PI;
    slope.surface = 'ramp';
    return slope;
  }
  return { body, roof, front: glass(frontBase, frontRoof), rear: glass(rearBase, rearRoof) };
}

// Только пешком и только в пределах шага. У камеры и водителя остаётся
// цельная граница кузова, в том числе при перестановке автомобиля.
export function walkingObstacles(world: Pick<World, 'player' | 'vehicles' | 'walls' | 'surfaces'>, distance: number) {
  const { player, vehicles } = world;
  const nearby = vehicles.filter(car => {
    const { width, depth } = car.model;
    const reach = Math.hypot(width / 2 + playerRadius, depth / 2 + playerRadius) + distance;
    return Math.hypot(car.x - player.x, car.z - player.z) <= reach;
  });
  if (!nearby.length) return world;
  const walls = world.walls.filter(wall => !nearby.some(car => car.collider === wall));
  const surfaces = [...world.surfaces];
  for (const car of nearby) {
    const { body, roof, front, rear } = carSteps(car);
    walls.push(body, roof);
    surfaces.push(body, roof, front, rear);
  }
  return { walls, surfaces };
}
