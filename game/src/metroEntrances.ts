import { blockShelters, shelterParts } from './blocks';
import type { Pose } from './map';
import { localBox, type WallBox } from './structures';

type MetroEntrance = Pose & { id: string; name: string; color: string };

const downtown = blockShelters.find(shelter => shelter.id === 'town-metro-entrance')!;

export const entrances: MetroEntrance[] = [
  { id: 'metro-downtown', name: 'Downtown', color: '#4589D4',
    x: downtown.x, y: downtown.y, z: downtown.z, yaw: downtown.yaw },
  { id: 'metro-lake-madison', name: 'Lake Madison', color: '#5BA866', x: -181, y: 0, z: 2, yaw: Math.PI },
  { id: 'metro-blackhawk', name: 'Blackhawk', color: '#E98B42', x: -18, y: 0, z: 50.5, yaw: Math.PI },
  { id: 'metro-crown-pointe', name: 'Crown Pointe', color: '#9C6BD8', x: 234, y: 0.72, z: 0, yaw: 0 },
];

export const entranceDetails = entrances.map(entrance => {
  const { id, name, color, y } = entrance;
  const at = localBox(entrance);
  const isDowntown = id === 'metro-downtown';
  const isLake = id === 'metro-lake-madison';
  const isCrown = id === 'metro-crown-pointe';
  const { width, depth, height } = downtown;
  const shelter = { ...entrance, width, depth, height, label: name };
  const shell = isDowntown ? [] : shelterParts(shelter);
  const posts = [-1, 1].map(side => at(side * 2.76, 0, -0.72, 0.19, height - 0.28, 0.19));
  const glass = [-1, 1].map(side => at(side * 2.76, 0.08, 0, 0.08, 0.96, 1.38));
  const nameplate = { ...at(0, height, 0, 2.75, 0.43, 0.19), label: name, doubleSided: true };
  const pad = at(0, 0.023, 0, 6.05, 0.012, 2.85);
  const paths = isLake
    ? [at(0, 0.012, -7.68, 2.8, 0.017, 12.54), at(0, 0.013, 5.4, 2.8, 0.018, 8.2)]
    : [];

  const plaza: WallBox[] = [];
  const sideRails: WallBox[] = [];
  if (isCrown) {
    // Пандусы подходят к общей площадке, передний начинается у тротуара.
    plaza.push({ ...at(0, -y, 0, 6.55, y, 4.8), surface: 'flat' });
    plaza.push({ ...at(0, -y, -4.93, 3.8, y, 5.14), surface: 'ramp' });
    plaza.push({ ...at(0, -y, 4.69, 3.8, y, 4.66), yaw: Math.PI, surface: 'ramp' });
    sideRails.push(...[-1, 1].map(side => at(side * 3.15, 0, 0, 0.12, 0.95, 4.62)));
  }

  const guideStand = isDowntown ? {
    post: at(-2.16, 0, 0.46, 0.28, 1.26, 0.26),
    case: at(-2.16, 1.06, 0.46, 0.82, 0.96, 0.12),
  } : undefined;
  const bins = isDowntown ? [-0.61, 0.62].map(z => at(2.1, 0, z, 0.48, 0.79, 0.48)) : [];
  const walls = [...shell, ...posts, ...glass, nameplate, ...plaza, ...sideRails, ...bins];
  if (guideStand) walls.push(guideStand.post, guideStand.case);
  return { entrance, color, isDowntown, shell, posts, glass, nameplate, pad, paths, plaza, sideRails, guideStand, bins, walls };
});

export const entranceWalls: WallBox[] = entranceDetails.flatMap(details => details.walls);
