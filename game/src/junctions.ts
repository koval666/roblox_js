import { roadNodes as n, roads } from './roads';
import { localBox, type WallBox } from './structures';

const quarter = Math.PI / 2;
const white = '#F6F5EC';
const concrete = '#D7DADE';
const grass = '#78B84F';
const steel = '#46505A';

type Part = WallBox & { color: string };
export const junctionWalls: Part[] = [];
export const signs: (WallBox & { label: string })[] = [];
export const signals: WallBox[] = [];
export const crossings: WallBox[] = [];
export const rises: (Part & { sidewalk: number; lanes: number })[] = [];

function solid(box: WallBox, color: string, surface?: WallBox['surface']) {
  const part = { ...box, color, surface };
  junctionWalls.push(part);
  return part;
}

function origin({ x, z }: { x: number; z: number }, yaw = 0) {
  return localBox({ x, z, y: 0, yaw });
}

// Высоты и дальние концы подходов проектные. Обе арки стоят за переходами,
// на главной дороге остаются свободными все четыре полосы и оба тротуара.
export const arches = [n['arch-hospital'], n['arch-airport']];
export const overpasses = arches.map(({ x, z }) => ({ x, z: z - Math.sign(z) * 12 }));
for (const arch of arches) {
  const box = origin(arch);
  for (const side of [-1, 1]) {
    solid(box(9.5 * side, 0, 0, 1.6, 1.2, 2.2), white);
    solid(box(9.5 * side, 1.2, 0, 1.15, 2.8, 1.6), white);
  }
}

for (const bridge of overpasses) {
  const box = origin(bridge);
  solid(box(0, 4.1, 0, 20, 0.4, 3), concrete, 'flat');
  for (const side of [-1, 1]) {
    solid(box(9.5 * side, 0, 0, 0.75, 4.1, 2.6), '#E4D8AE');
    solid(box(0, 4.5, 1.44 * side, 20, 0.85, 0.12), white);
    // Восточный подход у терминала — town-plaza-ramp. Проход пешком
    // между столбиками оставляет свободным центр наклонной дорожки.
    const ramp = origin({ x: bridge.x + 16 * side, z: bridge.z }, -side * quarter);
    solid(ramp(0, 0, 0, 3, 4.5, 12), concrete, 'ramp');
    for (const edge of [-1, 1]) solid(ramp(edge * 0.92, 0, -6, 0.22, 0.85, 0.22), steel);
  }
}

export const portal = n['tunnel-brookhaven-street'];
const tunnel = origin(portal);
solid(tunnel(15.5, 4.45, 0, 31, 0.55, 20), grass, 'flat');
for (const side of [-1, 1]) {
  solid(tunnel(15.5, 0, 9.25 * side, 31, 4.45, 1.5), '#DFD7BE');
  const bank = origin({ x: portal.x + 15.5, z: portal.z + 17.5 * side }, side < 0 ? 0 : Math.PI);
  solid(bank(0, 0, 0, 31, 5, 15), grass, 'ramp');
}

// Сохраняем поперечный профиль G03, включая тротуары. До перекрёстков
// снова выходим на уровень земли, поэтому все повороты остаются плоскими.
function rise(id: string, axis: 'x' | 'z', start: number, crest: number, end: number, height: number) {
  const { points, width, sidewalk, lanes } = roads.find(road => road.id === id)!;
  for (const foot of [start, end]) {
    const yaw = (axis === 'x' ? quarter : 0) + (foot > crest ? Math.PI : 0);
    const box = origin({ ...points[0], [axis]: (foot + crest) / 2 }, yaw);
    const ramp = solid(box(0, 0, 0, width + 2 * sidewalk, height, Math.abs(foot - crest)), '#484E59', 'ramp');
    rises.push({ ...ramp, sidewalk, lanes });
  }
}
rise('outer-street-rise', 'x', -42, -65, -88, 3.5);
rise('town-garage-junction', 'z', -7, 8, 18, 2.8);

for (let i = 0; i < 4; i++) {
  const box = origin(n['town-cross'], i * quarter);
  const pole = solid(box(8.14, 0, -8.14, 0.2, 5.3, 0.2), steel);
  signals.push(pole);
  signs.push({ ...box(5.6, 4.55, -8.14, 3.9, 0.64, 0.12), label: i % 2 ? 'Брукхейвен-авеню' : 'Улица Брукхейвен' });
  crossings.push(box(0, 0, -7.24, 12, 0.02, 1.94));
}

// Названия улиц подтверждены в центре. На кольце обозначаем направления
// по ориентирам карты, не присваивая внешним дорогам вымышленных названий.
function sign(node: keyof typeof n, dx: number, dz: number, yaw: number, label: string) {
  const box = origin({ x: n[node].x + dx, z: n[node].z + dz }, yaw);
  solid(box(0, 0, 0, 0.13, 3.2, 0.13), steel);
  signs.push({ ...box(0, 2.56, 0, 3.7, 0.64, 0.16), label });
}
sign('town-bank-junction', 5.6, 8.1, 0, 'Мэйпл-драйв');
sign('town-maple-school', 5.5, -5.5, 0, 'Школьная улица');
sign('town-hospital-junction', -8.1, 5.6, 0, 'Больница');
sign('town-airport-access', -8.1, -5.6, Math.PI, 'Аэропорт');
sign('town-garage-junction', -5.6, 8.1, 0, 'Улица Брукхейвен');
sign('ring-rise-junction', 5.6, -8.1, quarter, 'Центр');
sign('ring-tunnel-junction', -5.6, 8.1, quarter, 'Тоннель');
sign('ring-airport-junction', -8.1, 5.6, 0, 'Аэропорт');
sign('ring-hospital-junction', 8.1, -5.6, 0, 'Больница');
sign('ring-pier-junction', 4.1, 5.6, 0, 'Пирс');
