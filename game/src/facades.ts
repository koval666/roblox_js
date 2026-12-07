import { blockUpperRooms, type BlockBuilding } from './blocks';
import { motelFacade, motelId } from './motel';
import { isVehicleEntrance } from './publicDoors';
import { localBox, type WallBox } from './structures';

const ink = '#273746';
const slate = '#506473';
const shade = '#708998';
const glass = '#6395A8';
const blue = '#3B649C';
const aqua = '#338C94';
const snow = '#ECEFE6';
const stone = '#ADB5AE';
const sand = '#C8A580';
const brass = '#E2B566';
const coral = '#BC5545';
const brick = '#945241';
const leaf = '#356953';
const plum = '#703B82';
const rose = '#CB82A1';

type SmallShop = {
  wall: string;
  accent: string;
  canopy: number;
  upper?: 'apartments' | 'club' | 'dessert' | 'laundromat';
};

const shops: Record<string, SmallShop> = {
  'town-rockstar': { wall: ink, accent: rose, canopy: 0.24 },
  'town-dentist': { wall: snow, accent: aqua, canopy: 0.22 },
  'town-starbrooks': { wall: sand, accent: leaf, canopy: 0.85 },
  'town-zerizon': { wall: slate, accent: blue, canopy: 0.36 },
  'town-library': { wall: sand, accent: brick, canopy: 0.15 },
  'town-post-office': { wall: snow, accent: blue, canopy: 0.62 },
  'town-pet-adoption': { wall: sand, accent: coral, canopy: 0.58 },
  'town-pet-hospital': { wall: snow, accent: aqua, canopy: 0.3, upper: 'laundromat' },
  'town-brick': { wall: brick, accent: ink, canopy: 0.15 },
  'town-apartments': { wall: sand, accent: slate, canopy: 0.48, upper: 'apartments' },
  'town-salon': { wall: snow, accent: rose, canopy: 0.45, upper: 'club' },
  'town-arcade': { wall: ink, accent: plum, canopy: 0.75, upper: 'dessert' },
};

type Detail = WallBox & { color: string };
type Sign = WallBox & { label: string; background: string; doubleSided?: boolean };

export function publicFacade(building: BlockBuilding) {
  if (building.id === motelId) return motelFacade(building.label);
  const { width, height, depth, entrances, id } = building;
  const front = -depth / 2;
  const box = localBox(building);
  const details: Detail[] = [];
  const signs: Sign[] = [];
  const shop = shops[id];
  const entranceTop = Math.max(...entrances.map(entry => entry.height));
  let wallColor = shop?.wall ?? building.color;
  let roofColor = ink;
  let trim = shop?.accent ?? snow;

  function panel(x: number, y: number, wide: number, tall: number, color: string,
    projection = 0.09, setback = 0) {
    details.push({ ...box(x, y, front - setback - projection / 2, wide, tall, projection), color });
  }

  function sign(x: number, y: number, wide: number, tall: number, background: string,
    label = building.label, projection = 0.12, support = 0) {
    panel(x, y, wide + 0.18, tall + 0.11, background, projection - support, support);
    signs.push({ ...box(x, y + 0.055, front - projection - 0.01, wide, tall, 0), label, background });
  }

  function glazing(draw: typeof panel, x: number, y: number, wide: number, tall: number, frame: string, pane: string) {
    draw(x, y, wide, tall, frame, 0.061);
    draw(x, y + 0.09, wide - 0.17, tall - 0.18, pane, 0.016, 0.061);
    if (wide > 1.55) draw(x, y + 0.07, 0.06, tall - 0.14, frame, 0.024, 0.077);
  }

  function window(x: number, y: number, wide: number, tall: number, frame = ink, pane = glass) {
    glazing(panel, x, y, wide, tall, frame, pane);
  }

  function sidePanel(side: number): typeof panel {
    return (z, y, wide, tall, color, projection = 0.09, setback = 0) => {
      const x = side * (width / 2 + setback + projection / 2);
      details.push({ ...box(x, y, z, projection, tall, wide), color });
    };
  }

  function windows(left: number, right: number, y: number, tall: number, spacing: number,
    inset = 0.24, frame = ink, pane = glass, draw = panel) {
    const span = right - left;
    if (span < inset + 0.36) return;
    const count = Math.ceil(span / spacing);
    const pitch = span / count;
    for (let i = 0; i < count; i++) glazing(draw, left + (i + 0.5) * pitch, y, pitch - inset, tall, frame, pane);
  }

  function shopfront(y: number, tall: number, spacing: number, frame = ink, pane = glass) {
    let left = -width / 2 + 0.28;
    for (const entry of entrances) {
      windows(left, entry.offset - entry.width / 2 - 0.18, y, tall, spacing, 0.25, frame, pane);
      left = entry.offset + entry.width / 2 + 0.18;
    }
    windows(left, width / 2 - 0.28, y, tall, spacing, 0.25, frame, pane);
  }

  function border(y: number, tall: number, color: string, projection = 0.15) {
    panel(0, y, width + 0.12, tall, color, projection);
  }

  function cross(x: number, y: number, color: string, size = 1.3, setback = 0.14) {
    panel(x, y + size * 0.33, size, size * 0.34, color, 0.053, setback);
    panel(x, y, size * 0.34, size, color, 0.053, setback + 0.002);
  }

  function sideWindows(side: number, y: number, tall: number, spacing: number,
    frame = ink, pane = glass, start = 0.42, stop = depth - 0.42) {
    windows(front + start, front + stop, y, tall, spacing, 0.28, frame, pane, sidePanel(side));
  }

  function rearExit(outside: string, inside: string, background: string, frame: string) {
    const entry = building.rearEntrance;
    if (!entry) return;
    const { at, width, height, offset } = entry;
    const exit = localBox(at);
    details.push({ ...exit(0, height + 0.03, -0.21, width + 0.42, 0.52, 0.42), color: background });
    for (const side of [-1, 1]) {
      details.push({ ...exit(side * (width / 2 + 0.075), 0, -0.055, 0.15, height, 0.11), color: frame });
    }
    signs.push({ ...exit(0, height + 0.085, -0.42, width, 0.42, 0), label: outside, background },
      { ...box(offset, height + 0.085, depth / 2 - 0.265, width, 0.42, 0), label: inside, background });
  }

  switch (id) {
    case 'town-police': // C7: светлые стены, тёмный пояс и крупное остекление второго этажа.
      wallColor = snow;
      trim = ink;
      border(3.2, 0.47, ink, 0.82);
      border(height - 0.14, 0.35, ink, 0.32);
      shopfront(0.64, 2.12, 4.2);
      windows(-width / 2 + 0.52, width / 2 - 3, 4.02, 2.4, 4.6);
      panel(width / 2 - 1.5, 3.67, 2.25, 3.1, slate, 0.19);
      panel(width / 2 - 1.5, 4.5, 1.42, 1.48, blue, 0.05, 0.19);
      cross(width / 2 - 1.5, 4.8, brass, 0.89, 0.242);
      sign(0, 3.37, 4.7, 0.6, blue, building.label, 0.87);
      for (const side of [-1, 1]) {
        const paintSide = sidePanel(side);
        paintSide(-0.45, 3.2, depth - 0.9, 0.47, ink, 0.82);
        paintSide(-0.15, height - 0.14, depth - 0.3, 0.35, ink, 0.32);
        sideWindows(side, 0.68, 2.1, 4.08, ink, glass, 0.42, depth - 2.24);
        sideWindows(side, 4.02, 2.4, 4.08, ink, glass, 0.42, depth - 1.46);
      }
      break;
    case 'town-daycare':
      wallColor = snow;
      border(3.26, 0.24, brass, 0.66);
      border(height - 0.12, 0.34, leaf, 0.23);
      for (const [index, color] of [leaf, coral, blue, brass, aqua].entries()) {
        panel((index - 2) * 1.45, 3.5, 1.36, 0.66, color, 0.15);
      }
      shopfront(0.84, 1.96, 2.9, snow);
      sideWindows(1, 0.84, 1.96, 3.6, snow);
      sign(0, 2.84, 5.2, 0.52, leaf, building.label, 0.7);
      break;
    case 'town-hospital': // D2–D3: крупный светлый корпус и отдельный въезд скорой.
      wallColor = snow;
      trim = shade;
      border(3.45, 0.24, aqua, 0.82);
      border(7.81, 0.28, slate, 0.27);
      shopfront(0.71, 2.12, 4.1);
      windows(-width / 2 + 0.55, width / 2 - 2.42, 4.13, 1.32, 4.0);
      windows(-width / 2 + 0.55, width / 2 - 2.42, 5.96, 1.32, 4.0);
      panel(width / 2 - 1.48, 3.76, 1.93, 4.05, stone, 0.13);
      cross(width / 2 - 1.48, 6.05, coral);
      sign(2, 3.46, 8.2, 0.53, aqua, building.label, 0.85);
      sign(-7, 3.48, 3.65, 0.44, coral, 'Скорая помощь', 0.85);
      for (const side of [-1, 1]) {
        sideWindows(side, 0.71, 2.12, 4.1);
        sideWindows(side, 4.13, 1.32, 4.0);
        sideWindows(side, 5.96, 1.32, 4.0);
        sidePanel(side)(0, 7.81, depth, 0.28, slate, 0.19);
      }
      break;
    case 'town-school': // D01: светлая рама остекления и красный пояс корпуса.
      wallColor = snow;
      trim = snow;
      roofColor = brick;
      border(3.23, 0.44, coral, 0.22);
      border(height - 0.18, 0.25, coral, 0.22);
      shopfront(0.91, 1.93, 4.1, snow);
      windows(-width / 2 + 0.28, -3.75, 4.42, 1.83, 4.05, 0.28, snow);
      windows(3.75, width / 2 - 0.28, 4.42, 1.83, 4.05, 0.28, snow);
      panel(0, 3.67, 6.4, 0.28, snow, 1.06);
      sign(0, 5, 6.1, 1.04, brick, building.label, 0.25);
      for (const side of [-1, 1]) {
        sidePanel(side)(0, 3.23, depth, 0.44, coral, 0.16);
        sideWindows(side, 0.91, 1.93, 4.1, snow);
        sideWindows(side, 4.42, 1.83, 4.05, snow);
      }
      rearExit('Спортивный зал', 'Выход на поле', brick, snow);
      break;
    case 'town-hall':
    case 'town-bank': {
      const cityHall = id === 'town-hall';
      wallColor = cityHall ? sand : stone;
      trim = snow;
      roofColor = slate;
      const portico = cityHall ? 5.5 : 4.15;
      for (const side of [-1, 1]) {
        panel(side * portico / 2, 0.05, 0.45, height - 1.6, snow, 0.29);
        panel(side * portico / 2, height - 1.58, 0.67, 0.22, snow, 0.45);
        window(side * (portico + width) / 4, 1.18, 1.65, 1.89, snow);
      }
      panel(0, height - 1.36, portico + 1.06, 0.35, snow, 0.6);
      panel(0, height - 1.01, portico - 0.14, 0.23, snow, 0.47);
      window(0, 4.43, cityHall ? 2.9 : 1.45, cityHall ? 1.42 : 0.63, snow);
      sign(0, 3.14, portico, 0.82, cityHall ? slate : leaf, building.label, 0.49);
      border(height - 0.27, 0.22, stone);
      break;
    }
    case 'town-fire': {
      wallColor = stone;
      border(4.33, 0.24, coral, 0.79);
      border(height - 0.22, 0.25, shade, 0.26);
      windows(-6.5, 6.5, 5.15, 1.13, 3.4, 0.32, snow);
      sign(-0.7, 6.35, width - 3.2, 0.49, coral);

      const bays = entrances.filter(entry => isVehicleEntrance(entry.id));
      for (const { offset, width, height } of bays) {
        // Открытые полотна лежат горизонтально на направляющих под перекрытием.
        const length = height - 0.12;
        const bottom = height - 0.08;
        details.push({ ...box(offset, bottom, front + length / 2 + 0.16, width - 0.14, 0.08, length), color: coral });
        for (const side of [-1, 1]) {
          details.push({ ...box(offset + side * (width / 2 - 0.035), bottom - 0.025, front + length / 2 + 0.16,
            0.07, 0.11, length + 0.14), color: slate });
        }
        for (const row of [0.8, 1.45]) {
          for (const pane of [-1, 0, 1]) {
            details.push({ ...box(offset + pane * width / 3, bottom - 0.016, front + row,
              width / 3 - 0.23, 0.018, 0.27), color: glass });
          }
        }
      }
      const [left, right] = bays;
      const pierLeft = left.offset + left.width / 2;
      const pierRight = right.offset - right.width / 2;
      const pier = (pierLeft + pierRight) / 2;
      for (let y = 0.22; y < left.height; y += 0.22) {
        panel(pier, y, pierRight - pierLeft, 0.018, shade, 0.013);
      }
      break;
    }
    case 'town-greasy-gary': {
      wallColor = snow;
      trim = coral;
      roofColor = coral;
      border(4.33, 0.24, coral, 0.79);
      border(height - 0.22, 0.25, coral, 0.26);
      shopfront(1.1, 1.64, 3.0, trim);
      sign(-0.7, 4.79, width - 3.2, 0.74, ink);
      break;
    }
    case 'town-grocery': // C4: тёмные переплёты и бирюзовые стойки, в том числе за углом.
      wallColor = stone;
      trim = ink;
      border(3.04, 0.22, ink, 0.74);
      border(height - 0.26, 0.33, aqua, 0.3);
      shopfront(0.37, 2.5, 2.25);
      windows(-width / 2 + 0.36, width / 2 - 0.36, 3.44, 1.8, 2.8, 0.15);
      for (const side of [-1, 1]) {
        panel(side * (width / 2 - 0.15), 0, 0.27, height, aqua, 0.18);
        sideWindows(side, 0.38, 2.48, 2.9, ink, glass, 0.34, depth - 1.85);
        sideWindows(side, 3.44, 1.8, 2.9, ink, glass, 0.34, depth - 1.85);
        sidePanel(side)(0, 3.04, depth - 0.48, 0.22, ink, 0.23);
      }
      sign(3, 3.1, 4.06, 0.47, ink, building.label, 0.78);
      break;
    case 'town-plaza': // C5: три секции остекления, более высокий портал по центру.
      wallColor = slate;
      trim = snow;
      shopfront(0.42, 2.75, 4.65);
      for (const [x, wide, tall] of [[-8.55, 6.6, 2.6], [0, 6.8, 3.83], [8.55, 6.6, 2.6]]) {
        window(x, 3.66, wide, tall);
        panel(x, 3.24, wide + 0.36, 0.24, ink, 0.86);
      }
      for (const x of [-12.55, -3.9, 3.9, 12.55]) {
        panel(x, 0.03, 0.38, Math.abs(x) < 5 ? height + 0.37 : height - 1.7, stone, 0.32);
      }
      panel(0, height - 1.15, 8.15, 1.74, stone, 0.32);
      sign(0, height - 0.76, 6.25, 0.93, ink, building.label, 0.35, 0.32);
      for (const side of [-1, 1]) {
        sideWindows(side, 0.51, 2.48, 4.65, ink, glass, 0.6, depth - 5.35);
        sideWindows(side, 3.67, 2.59, 4.65, ink, glass, 0.6, depth - 5.35);
        sidePanel(side)(-2.37, 3.23, depth - 5.12, 0.23, ink, 0.29);
      }
      break;
    case 'town-jetts': // C6: высокий центральный объём и тёплые рамы у террасы.
      wallColor = sand;
      trim = snow;
      roofColor = leaf;
      border(3.03, 0.23, leaf, 0.46);
      shopfront(0.51, 2.36, 3.0, snow, shade);
      for (const side of [-1, 1]) panel(side * 2.56, 0, 0.42, height + 0.59, leaf, 0.42);
      panel(0, 3.26, 4.7, height - 2.67, snow, 0.23);
      panel(0, height + 0.72, 5.76, 0.36, leaf, 0.76);
      panel(0, height + 0.59, 5.76, 0.13, brass, 0.58);
      sign(0, 4.5, 4.52, 0.97, leaf, building.label, 0.26, 0.23);
      for (const side of [-1, 1]) {
        sideWindows(side, 0.53, 2.57, 3.24, snow, shade, 0.59, depth - 3.2);
        sidePanel(side)(-1.3, 3.23, depth - 3.47, 0.24, leaf, 0.42);
      }
      break;
    case 'town-food-mart':
      wallColor = snow;
      trim = brass;
      roofColor = blue;
      shopfront(0.52, 2.12, 3.6);
      border(2.91, 0.29, blue, 0.85);
      border(height - 0.34, 0.35, blue, 0.43);
      sign(0, 3.41, 5.24, 0.87, blue);
      break;
    case 'town-frank':
      wallColor = slate;
      trim = aqua;
      border(3.36, 0.22, aqua, 0.69);
      shopfront(0.28, 2.32, 3.8);
      windows(-width / 2 + 0.35, width / 2 - 0.35, 5.07, 2.03, 3.65, 0.18);
      sign(0, 3.94, 8.9, 0.86, blue);
      break;
    case 'airport-terminal':
      wallColor = stone;
      trim = ink;
      border(3.52, 0.39, blue, 1.02);
      border(height - 0.23, 0.36, slate, 0.3);
      shopfront(0.53, 2.54, 3.7);
      windows(-width / 2 + 0.47, width / 2 - 0.47, 5.17, 1.92, 3.9, 0.16);
      sign(0, 7.43, 10.3, 0.62, blue, building.label, 0.35);
      sign(-4.5, 3.59, 3.21, 0.43, blue, 'Вылет', 1.06);
      sign(4.5, 3.59, 3.21, 0.43, blue, 'Прилёт', 1.06);
      rearExit('Перрон', 'К самолёту', blue, ink);
      break;
    case 'airport-tower':
      wallColor = stone;
      trim = ink;
      for (const side of [-1, 1]) {
        panel(side * 2.24, 0.02, 0.43, height - 2.3, snow, 0.12);
        details.push({ ...box(side * (width / 2 + 0.08), height - 2.48, 0, 0.25, 2.1, depth + 0.34), color: slate },
          { ...box(side * (width / 2 + 0.23), height - 2.3, 0, 0.12, 1.74, depth - 0.31), color: glass });
      }
      windows(-width / 2 - 0.18, width / 2 + 0.18, height - 2.48, 2.1, 3.4, 0.04, slate);
      border(height - 0.38, 0.47, ink, 0.42);
      sign(0, 3.22, 4.95, 0.61, slate, building.label, 0.16);
      break;
    case 'airport-hangar':
      wallColor = shade;
      trim = snow;
      roofColor = slate;
      shopfront(1.52, 1.31, 2.7, slate);
      border(6.51, 0.14, blue, 0.58);
      border(height - 0.21, 0.31, snow, 0.29);
      sign(0, 6.9, 5.45, 0.69, blue);
      break;
    case 'stables':
      wallColor = brick;
      trim = snow;
      roofColor = slate;
      border(3.08, 0.24, snow, 0.78);
      border(height - 0.2, 0.34, slate, 0.24);
      shopfront(1.13, 1.49, 2.65, snow, shade);
      sign(0, 4.16, 5.0, 0.81, brick);
      break;
    default: {
      const { accent, canopy, upper } = shop ?? { accent: slate, canopy: 0.3 };
      const awning = entranceTop + 0.17;
      shopfront(0.47, 2.06, 2.6, upper === 'dessert' ? rose : ink);
      border(awning, 0.28, accent, canopy);
      border(height - 0.17, 0.21, accent, 0.18);
      sign(0, awning + 0.35, width - 0.72, 0.68, accent);
      if (upper === 'apartments') {
        windows(-width / 2 + 0.42, width / 2 - 0.42, 4.48, 1.4, 2.4, 0.42, snow);
        windows(-width / 2 + 0.42, width / 2 - 0.42, 6.73, 1.4, 2.4, 0.42, snow);
        border(6.27, 0.15, slate, 0.44);
      }
      const upperRoom = blockUpperRooms.find(room => room.buildingId === id);
      if (upperRoom) {
        const color = upper === 'club' ? plum : upper === 'dessert' ? rose : aqua;
        windows(-width / 2 + 0.36, width / 2 - 0.36, 4.26, 1.9, 2.5, 0.16, color);
        sign(0, 6.36, width - 0.72, 0.6, color, upperRoom.label);
      }
      break;
    }
  }

  for (const entry of entrances) {
    const { offset, width, height } = entry;
    const vehicle = isVehicleEntrance(entry.id);
    const jamb = vehicle ? 0.18 : 0.09;
    const frame = id === 'town-fire' && vehicle ? coral : trim;
    if (!vehicle) {
      details.push({ ...box(offset, 0.032, front - 0.21, width, 0.009, 0.74), color: stone });
    }
    panel(offset, height, width + jamb * 2, jamb, frame, 0.12);
    for (const side of [-1, 1]) {
      panel(offset + side * (width + jamb) / 2, 0, jamb, height, frame, 0.12);
    }
  }

  return { wallColor, roofColor, details, signs };
}
