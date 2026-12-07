import { localBox, type WallBox } from './structures';

export const schoolAuditoriumId = 'town-school-auditorium';
export const schoolStageSwitchId = 'town-school-stage-switch';
export const schoolStageDeckColor = '#705142';
export const schoolStageCurtainColor = '#693244';

export function schoolStage(room: WallBox): WallBox {
  return { ...localBox(room)(room.width / 2 - 1.45, 0, 0, 2.65, 0.16, room.depth - 0.26), surface: 'flat' };
}

export function createSchoolStageSwitch(room: WallBox) {
  const box = localBox(room);
  const stage = schoolStage(room);
  return {
    id: schoolStageSwitchId, kind: 'switch' as const, on: false,
    ...box(-room.width / 2 + 2, 1.16, -room.depth / 2 + 0.145, 0.32, 0.26, 0.1),
    lamp: { ...stage, y: room.y + room.height - 0.34, width: 0.86, height: 0.21, depth: 0.24 },
  };
}
