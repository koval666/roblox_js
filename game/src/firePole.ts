import { blockBuildings } from './blocks';
import { playerHeight, playerRadius, segmentFraction } from './collision';
import type { World } from './game';
import { localBox } from './structures';

const building = blockBuildings.find(({ id }) => id === 'town-fire')!;
export const firePoleOpening = { x: -2.85, z: -5.85, radius: 1.58, frame: 1.68, elevation: 4.4 };
const { x, z, frame, elevation } = firePoleOpening;
const garageY = 0.01;
const at = localBox(building);
const diameter = 0.18;
const pole = at(x, garageY, z, diameter, building.height - garageY, diameter);
const approach = at(x, elevation + 1.2, z, 0, 0, 0);
const shaft = at(x + 0.76, elevation, z, 0, 0, 0);
const exit = at(x + 2.2, garageY, z, 0, 0, 0);
const barWidth = 0.08;
const guards = [-1, 1].flatMap(side => [
  at(x + side * frame, elevation, z, barWidth, 0.94, 2 * frame + barWidth),
  at(x, elevation, z + side * frame, 2 * frame - barWidth, 0.94, barWidth),
]);

export const firePole = {
  buildingId: building.id, pole, guards,
  shaft, exit,
  target: { ...approach, id: `${building.id}-pole`, kind: 'firePole' as const, collider: pole },
};

type PoleWorld = Pick<World, 'walls' | 'player' | 'poleTime'>;

export function firePoleClear({ walls }: Pick<PoleWorld, 'walls'>) {
  const feet = garageY + playerRadius + 0.02;
  const head = playerHeight - playerRadius;
  return segmentFraction({ ...shaft, y: elevation + head }, { ...shaft, y: feet }, walls, playerRadius) === 1
    && [feet, garageY + head].every(y =>
      segmentFraction({ ...shaft, y }, { ...exit, y }, walls, playerRadius) === 1);
}

export function startFirePole(world: PoleWorld) {
  if (Math.abs(world.player.y - elevation) > 0.02 || !firePoleClear(world)) return;
  world.poleTime = 0;
  Object.assign(world.player, { x: shaft.x, z: shaft.z, yaw: shaft.yaw - Math.PI / 2,
    grounded: false, verticalSpeed: 0, walkDistance: 0 });
}

const slideSeconds = 0.95;
const stepOffSeconds = 0.28;

export function advanceFirePole(world: PoleWorld, seconds: number) {
  const time = world.poleTime! + seconds;
  if (time >= slideSeconds + stepOffSeconds) {
    Object.assign(world.player, { x: exit.x, y: exit.y, z: exit.z, grounded: true });
    world.poleTime = undefined;
    return;
  }
  const slide = Math.min(1, time / slideSeconds);
  const stepOff = Math.max(0, (time - slideSeconds) / stepOffSeconds);
  Object.assign(world.player, {
    x: shaft.x + (exit.x - shaft.x) * stepOff,
    y: elevation + (garageY - elevation) * slide,
    z: shaft.z + (exit.z - shaft.z) * stepOff,
  });
  world.poleTime = time;
}
