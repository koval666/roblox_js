import { blockGround, type BlockGround } from './blocks';
import { islandPoint } from './island';
import { parkBox } from './park';
import type { RestPlace } from './rest';
import { localBox, type WallBox } from './structures';

function ground(id: string): BlockGround {
  return blockGround.find(pad => pad.id === id)!;
}

export const pier = ground('shore-pier');
export const isletPier = ground('islet-pier');
export const paddock = ground('stables-paddock');
export const courts = blockGround.filter(pad => pad.style === 'court');
export const airportFront = ground('airport-front');
export const airportApron = ground('airport-apron');
export const beach = islandPoint(549, 412);

export const beachPath = [islandPoint(517, 441), islandPoint(523, 428), islandPoint(532, 415),
  { x: beach.x, z: beach.z - 6 }];

// Защищены боковые участки у конца настила. Подход, торец и выход в пролив открыты.
const onPier = localBox(pier);
export const pierRails = [-1, 1].map(side => onPier(side * 2.87, pier.height, 5.05, 0.2, 0.99, 7.1));
export const pierBollards = [-1, 1].map(side => onPier(side * 2.59, pier.height, 10.55, 0.35, 0.52, 0.35));

const inPaddock = localBox(paddock);
export const paddockFence = [
  inPaddock(0, 0, -paddock.depth / 2, paddock.width, 1.29, 0.19),
  inPaddock(0, 0, paddock.depth / 2, paddock.width, 1.29, 0.19),
  inPaddock(-paddock.width / 2, 0, -4.5, 0.19, 1.29, 15),
  inPaddock(-paddock.width / 2, 0, 9.5, 0.19, 1.29, 5),
  inPaddock(paddock.width / 2, 0, -9.5, 0.19, 1.29, 5),
  inPaddock(paddock.width / 2, 0, 4.5, 0.19, 1.29, 15),
];
export const paddockTrough = inPaddock(7.2, 0, -8.9, 3.6, 0.8, 1.26);
export const hay = [inPaddock(-8.9, 0, -9.5, 2.3, 0.8, 1.22), inPaddock(-8.9, 0, -8.15, 1.8, 0.72, 1.1)];

export const parasols = [-6.3, 6.3].map(x => parkBox(beach.x + x, 0, beach.z - 1.75, 0.54, 2.75, 0.54));
export const apronLights = [-21.5, -11.5, -1.5, 8.5, 18.5].map(z =>
  localBox(airportApron)(-18.4, 0, z, 0.26, 0.32, 0.26));

function seat(id: string, collider: WallBox): RestPlace {
  const { x, y, z, yaw } = collider;
  const surfaceHeight = 0.54;
  return { id, x, y: y + surfaceHeight + 0.2, z, yaw, kind: 'chair', collider, surfaceHeight };
}

export const beachSeats = parasols.map((pole, i) =>
  seat(`beach-bench-${i + 1}`, parkBox(pole.x, 0, beach.z, 2, 1.03, 0.71)));
export const pierSeat = seat('shore-pier-bench', parkBox(pier.x + 2.03, pier.height, pier.z + 5.5,
  2.3, 1.03, 0.72, -Math.PI / 2));
const courtApproach = ground('rise-courts');
export const courtSeats = [-10.7, 10.7].map((z, i) => seat(`rise-courts-bench-${i + 1}`,
  parkBox(courtApproach.x - 14.65, 0, courtApproach.z + z, 2.3, 1.03, 0.72, Math.PI / 2)));
// Лавка у южного торца терминала оставляет свободный проезд с авеню.
export const airportSeat = seat('airport-front-bench', parkBox(airportFront.x - 1.65, 0,
  airportFront.z - airportFront.width / 2 - 1.55, 2.24, 1.03, 0.68, Math.PI / 2));

function sign(label: string, color: string, x: number, y: number, z: number, width: number, yaw = 0) {
  const board = parkBox(x, y + 1.06, z, width, 0.58, 0.095, yaw);
  const at = localBox({ ...board, y });
  const posts = [-1, 1].map(side => at(side * (width / 2 - 0.13), 0, 0, 0.12, 1.25, 0.12));
  return { label: { ...board, label, background: color, doubleSided: true }, posts };
}

export const beachSign = sign('Пляж', '#2C7480', beach.x - 3, 0, beach.z - 15.5, 2.8, 0.53);
export const pierSign = sign(pier.label!, '#2C7480', pier.x + 2.38, pier.height, pier.z - 7.8, 1.2);
export const paddockSign = sign(paddock.label!, '#754A3A', paddock.x - paddock.width / 2, 0,
  paddock.z + 0.85, 2.75, Math.PI / 2);
export const courtsSign = sign(courtApproach.label!, '#365356', courtApproach.x + 14, 0,
  courtApproach.z + 3.4, 2.6, Math.PI / 2);
export const apronSign = sign(airportApron.label!, '#2E4665', airportApron.x + 17.1, 0, airportApron.z + 19.3, 2.95, Math.PI);
export const terminalSign = sign('Входы в терминал', '#2E4665', airportFront.x - 3.95, 0,
  airportFront.z + airportFront.width / 2 + 0.75, 2.65);
export const outdoorSigns = [beachSign, pierSign, paddockSign, courtsSign, apronSign, terminalSign];

export const outdoorSeats = [...beachSeats, pierSeat, ...courtSeats, airportSeat];
export const outdoorWalls: WallBox[] = [
  ...pierRails, ...pierBollards, ...paddockFence, paddockTrough, ...hay, ...parasols, ...apronLights,
  ...outdoorSigns.flatMap(({ label, posts }) => [label, ...posts]), ...outdoorSeats.map(({ collider }) => collider),
];
