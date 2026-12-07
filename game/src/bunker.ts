import { playerHeight, playerRadius } from './collision';
import { portal } from './junctions';
import type { Pose } from './map';
import { localBox, type WallBox } from './structures';

export const bunkerEntrance = {
  id: 'town-agency-bunker',
  from: 'town-rotten-robbie',
  x: portal.x, y: 0, z: portal.z - 29, yaw: Math.PI / 2,
};

const at = localBox(bunkerEntrance);
const earth = '#957451';
const turf = '#78B84F';
const concrete = '#63716D';
const doorway = 2.7;
const doorHeight = 2.75;
const chamberHeight = 3.24;
const crest = 4.45;

function part(bounds: WallBox, color: string) {
  return { ...bounds, color };
}

function cover(bounds: WallBox, surface: 'flat' | 'ramp') {
  return part({ ...bounds, surface }, turf);
}

// Помещение находится за западным торцом склона, сбоку от дорожного тоннеля.
// Локальная ось +Z ведёт от магазина в помещение, +X — вдоль фасада от дороги.
export const bunkerParts = [
  part({ ...at(1, -0.03, 5.4, 10, 0.1, 11.2), surface: 'flat' }, '#818880'),
  part(at(1, 0, 10.81, 10, chamberHeight, 0.38), concrete),
  part(at(-3.8, 0, 5.5, 0.4, chamberHeight, 11), earth),
  part(at(5.8, 0, 5.5, 0.4, chamberHeight, 11), concrete),
  part(at(-(4 + doorway / 2) / 2, 0, -0.12, 4 - doorway / 2, chamberHeight, 0.42), earth),
  part(at((6 + doorway / 2) / 2, 0, -0.12, 6 - doorway / 2, chamberHeight, 0.42), earth),
  part(at(0, doorHeight, -0.12, doorway, chamberHeight - doorHeight, 0.42), earth),
  cover(at(1, chamberHeight, 5.34, 10, crest - chamberHeight, 11.32), 'flat'),
  cover({ ...at(8.6, 0, 5.5, 11, crest, 5.2), yaw: 0 }, 'ramp'),
  cover({ ...at(1, 0, 12.75, 10, crest, 3.5), yaw: -Math.PI / 2 }, 'ramp'),
];

export const bunkerFurniture = {
  console: part(at(3.95, 0.07, 8, 2.05, 1.06, 1.25), '#354A4E'),
  storage: [1.9, 4.35].map(z => part(at(5.17, 0.07, z, 1.04, 2.17, 1.96), '#546767')),
  bench: part(at(-3.01, 0.07, 7.45, 0.9, 0.56, 3.05), '#575249'),
};

export const bunkerWalls: WallBox[] = [
  ...bunkerParts, bunkerFurniture.console, ...bunkerFurniture.storage, bunkerFurniture.bench,
];

const panel = at(0, 0.07, -0.16, doorway + 0.08, doorHeight - 0.07, 0.3);
const slide = doorway + 0.12;

export function createBunker() {
  return { panel: { ...panel, color: earth }, progress: 0 };
}

export function updateBunker(bunker: ReturnType<typeof createBunker>, player: Pick<Pose, 'x' | 'y' | 'z'>, seconds: number) {
  const { x, z } = bunkerEntrance;
  // Зона захватывает обе стороны входа и весь путь створки с запасом на тело.
  const wantOpen = Math.abs(player.x - x) <= 4
    && player.z >= z - slide - panel.width / 2 - playerRadius
    && player.z <= z + panel.width / 2 + playerRadius
    && player.y < doorHeight && player.y + playerHeight > 0;
  const amount = seconds / 0.42;
  const progress = wantOpen ? Math.min(1, bunker.progress + amount) : Math.max(0, bunker.progress - amount);
  if (progress === bunker.progress) return;
  bunker.progress = progress;
  bunker.panel.z = panel.z - slide * progress;
}
