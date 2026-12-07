import { createDoubleDoor } from './doors';
import type { World } from './game';
import type { Pose } from './map';
import { publicInteriors } from './publicRooms';
import { localBox, type WallBox } from './structures';

const hospital = publicInteriors.find(({ building }) => building.id === 'town-hospital')!;
export const xray = hospital.rooms.find(room => room.id === 'town-hospital-xray')!;
const inXray = localBox(xray.bounds);
export function createHospitalDoors() {
  return [xray, hospital.rooms.find(room => room.id === 'town-hospital-operating-room')!].map(room => {
    const door = room.doorway!;
    return createDoubleDoor({ ...door, y: room.bounds.y, id: room.id + '-door' }, door.width, 2.38, '#304D78');
  });
}

export const panel = inXray(-0.72, 0.02, xray.bounds.depth / 2 - 0.115, 1.25, 2.36, 0.075);

// Отдельные закрытые помещения ниже карты, как у платформ метро.
// Подземные стены не участвуют в расчётах движения на улице.
function chamber(id: string, x: number, width: number, depth: number) {
  const origin = { x, y: -14, z: 75, yaw: 0 };
  const box = localBox(origin);
  const floor: WallBox = { ...box(0, -0.16, 0, width, 0.16, depth), surface: 'flat' };
  const shell = [box(0, 3.3, 0, width, 0.16, depth), ...[-1, 1].flatMap(side => [
    box(side * width / 2, 0, 0, 0.2, 3.3, depth),
    box(0, 0, side * depth / 2, width, 3.3, 0.2),
  ])];
  return { id, y: origin.y, box, floor, shell, surfaces: [floor], walls: [floor, ...shell] };
}

export const storeroom = chamber(xray.id + '-passage', 0, 4.4, 8);
export const agency = chamber('town-hospital-agency', 10, 6.5, 10);
export const shelving = storeroom.box(-1.72, 0, -0.8, 0.64, 2.2, 4.5);
export const desk = storeroom.box(0, 0, 3.18, 2.1, 1.05, 1.1);
export const fallenChair = storeroom.box(1.5, 0, 1.4, 0.85, 0.75, 0.94);
export const backPanel = storeroom.box(0, 0, -3.86, 1.25, 2.36, 0.07);
export const stool = agency.box(0, 0, 3.35, 0.84, 0.86, 0.82);
storeroom.walls.push(shelving, desk, fallenChair);
agency.walls.push(stool);

export type HospitalRoom = typeof storeroom | typeof agency;
function passage(id: string, label: string, at: Pose, destination: Pose, room?: HospitalRoom, collider?: WallBox) {
  return { id, label, x: at.x, y: at.y, z: at.z, kind: 'hospital' as const, destination, room, collider };
}

export const xrayEntry = passage(storeroom.id + '-in', 'Пройти за панель',
  localBox(panel)(0, 1.15, -0.06, 0, 0, 0), storeroom.box(0, 0, -2.6, 0, 0, 0), storeroom);
export const panelReturn = passage(storeroom.id + '-out', 'Вернуться в рентгеновскую',
  localBox(backPanel)(0, 1.15, 0.06, 0, 0, 0), { ...inXray(-0.72, 0, 0.6, 0, 0, 0), yaw: xray.bounds.yaw + Math.PI });
export const deskButton = passage(storeroom.id + '-button', 'Нажать синюю кнопку',
  localBox(desk)(0, 0.88, -0.48, 0, 0, 0), agency.box(0, 0, -3.1, 0, 0, 0), agency, desk);
// Точный участок берега на видео не читается. Ориентир в игре — станция Lake Madison.
export const stoolButton = passage(agency.id + '-button', 'Нажать синюю кнопку',
  localBox(stool)(0, 0.71, -0.36, 0, 0, 0), { x: -181, y: 0, z: 23, yaw: Math.PI }, undefined, stool);

export function useHospitalPassage(world: World, target: typeof xrayEntry) {
  world.hospitalRoom = target.room;
  const { x, y, z, yaw } = target.destination;
  Object.assign(world.player, { x, y, z, yaw,
    walkDistance: 0, verticalSpeed: 0, grounded: true, swimming: target === stoolButton,
  });
  world.yaw = target.destination.yaw;
  world.pitch = 0.14;
}
