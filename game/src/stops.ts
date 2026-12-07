import { blockGround, blockShelters, parkingLayout } from './blocks';
import type { RestPlace } from './rest';
import { localBox, type WallBox } from './structures';

const stopIds = new Set(['town-stop-bank', 'town-stop-rotten', 'stop-hospital', 'stop-airport']);

function seat(id: string, bounds: WallBox): RestPlace {
  const surfaceHeight = 0.54;
  const collider = { ...bounds, yaw: bounds.yaw + Math.PI };
  return { ...collider, id: `${id}-seat`, y: collider.y + surfaceHeight + 0.2, kind: 'chair', collider, surfaceHeight };
}

export const busStops = blockShelters.filter(shelter => stopIds.has(shelter.id)).map(shelter => {
  const { id, width, depth, height } = shelter;
  const at = localBox(shelter);
  // Оставляем середину открытой для сквозного прохода между улицей и участком.
  const side = id === 'town-stop-rotten' ? -1 : 1;
  const bank = id === 'town-stop-bank';
  const seatX = side * (bank ? 1.02 : width / 2 - 0.65);
  const seatWidth = bank ? 0.75 : Math.min(1.28, width - 2.57);
  const bench = seat(id, at(seatX, 0, bank ? -0.02 : -0.24, seatWidth, 1.03, 0.58));
  const screen = at(seatX, 0.96, depth / 2 - 0.08, seatWidth, 1.34, 0.07);
  const plateX = -side * (width / 2 - 0.31);
  const busPlate = { ...at(plateX, height - 0.83, depth / 2 - 0.2, 0.61, 0.42, 0.08), label: 'Автобус' };
  const stopMap = at(plateX, 1.27, depth / 2 - 0.2, 0.44, 0.48, 0.065);
  return { shelter, bench, screen, busPlate, stopMap };
});

export const ambulancePad = blockGround.find(pad => pad.id === 'town-hospital-ambulance')!;
export const plazaParking = blockGround.find(pad => pad.id === 'town-plaza-parking')!;

const atAmbulance = localBox(ambulancePad);
const atPlaza = localBox(plazaParking);

// Машина стоит у глухого участка фасада. Бокс напротив въездных ворот свободен.
const { pitch, centerZ } = parkingLayout(ambulancePad);
const bay = atAmbulance(-pitch / 2, 0, centerZ, 0, 0, 0);
export const ambulanceSpawn = { x: bay.x, y: 0.031, z: bay.z, yaw: bay.yaw };

function sign(post: WallBox, label: string, width: number, background: string) {
  const board = localBox(post)(0, 1.67, 0, width, 0.53, 0.11);
  return { post, label: { ...board, label, background, doubleSided: true } };
}

export const ambulanceSign = sign(atAmbulance(-4.78, 0, 2.65, 0.13, 1.76, 0.13),
  'Скорая помощь', 2.38, '#963F49');
export const parkingSign = sign(atPlaza(-22.4, 0, -7.2, 0.13, 1.76, 0.13),
  'Парковка Haven Plaza', 3.2, '#355E89');

export const stopSeats = busStops.map(({ bench }) => bench);
export const stopWalls: WallBox[] = [
  ...busStops.flatMap(({ bench, screen, busPlate, stopMap }) => [bench.collider, screen, busPlate, stopMap]),
  ambulanceSign.post, ambulanceSign.label, parkingSign.post, parkingSign.label,
];
