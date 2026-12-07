import { blockBuildings, blockGround } from './blocks';
import { playerHeight, playerRadius, segmentFraction } from './collision';
import type { Pose } from './map';
import type { WallBox } from './structures';

// Боковые фасады выходят на проезды между кварталами. Точки подъёма предварительные.
export const roofAccess = [
  { id: 'town-police', side: 1, offset: 4 },
  { id: 'town-hospital', side: -1, offset: 5 },
  { id: 'town-frank', side: 1, offset: -4 },
].map(({ id, side, offset }) => {
  const building = blockBuildings.find(b => b.id === id)!;
  const pad = blockGround.find(p => p.id === id + '-pad')!;
  const roof = building.walls.find(w => w.y === building.height)!;
  const x = building.x + offset;
  const z = building.z + side * building.width / 2;
  const top = roof.y + roof.height;
  const yaw = side === 1 ? Math.PI : 0;
  const foot = { x, y: 0, z: z + side * 1.7, yaw };
  const landing = { x, y: top, z: z - side * 1.4, yaw: yaw + Math.PI };
  const ladder = { x, y: 0, z: z + side * 0.42, yaw, width: 1.28, height: top, depth: 0.22 };
  const helicopter = id === 'town-police' ? undefined : {
    x: pad.x, y: top, z: pad.z, yaw: 0, width: 4.8, height: 2.48, depth: 2.15,
  };
  return { pad, side, top, ladder, foot, landing, helicopter };
});

export const roofWalls = roofAccess.flatMap(({ ladder, helicopter }) =>
  helicopter ? [ladder, helicopter] : [ladder]);

export const ladders = roofAccess.flatMap(({ pad, foot, landing, ladder, side }) => [
  { kind: 'ladder' as const, id: pad.id + '-up', ...ladder, y: 1.2, collider: ladder,
    destination: { ...landing, yaw: foot.yaw } },
  { kind: 'ladder' as const, id: pad.id + '-down', x: ladder.x, y: landing.y + 0.85,
    z: ladder.z - side * 0.52, destination: { ...foot, yaw: landing.yaw } },
]);

// Не высаживаем героя внутрь припаркованной машины.
export function landingClear(at: Pose, walls: readonly WallBox[]) {
  return segmentFraction({ ...at, y: at.y + playerRadius + 0.02 },
    { ...at, y: at.y + playerHeight - playerRadius }, walls, playerRadius) === 1;
}
