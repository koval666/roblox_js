import { playerRadius, supportHeight } from './collision';
import type { InteractionTarget } from './interaction';
import type { Pose } from './map';
import { ambulanceSpawn } from './stops';
import type { WallBox } from './structures';

export interface VehicleModel {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly wheelRadius: number;
  readonly wheelWidth: number;
  readonly track: number;
  readonly wheelbase: number;
  readonly driver: Readonly<Pose>;
  readonly bodyCorner: number;
  readonly lamps: 'bar' | 'round' | 'vertical';
  readonly cabin: {
    readonly beltHeight: number;
    readonly frontBase: number;
    readonly rearBase: number;
    readonly frontRoof: number;
    readonly rearRoof: number;
    readonly roofWidth: number;
    readonly roofRise: number;
    readonly glazing: 'standard' | 'dark' | 'cargo';
  };
}

const sedan: VehicleModel = {
  width: 2.12, depth: 4.62, height: 1.52,
  wheelRadius: 0.34, wheelWidth: 0.24, track: 1.83, wheelbase: 2.7,
  driver: { x: -0.44, y: 0.74, z: 0.32, yaw: 0 },
  bodyCorner: 0.19, lamps: 'bar',
  cabin: {
    beltHeight: 0.91, frontBase: 1.23, rearBase: -1.38, frontRoof: 0.50, rearRoof: -0.76,
    roofWidth: 0.71, roofRise: 0.05, glazing: 'standard',
  },
};

const compact: VehicleModel = {
  width: 1.92, depth: 3.56, height: 1.64,
  wheelRadius: 0.323, wheelWidth: 0.205, track: 1.67, wheelbase: 2.44,
  driver: { x: -0.38, y: 0.76, z: 0.38, yaw: 0 },
  bodyCorner: 0.30, lamps: 'round',
  cabin: {
    beltHeight: 0.95, frontBase: 1.12, rearBase: -1.46, frontRoof: 0.46, rearRoof: -1.26,
    roofWidth: 0.76, roofRise: 0.13, glazing: 'dark',
  },
};

const van: VehicleModel = {
  width: 2.28, depth: 5.10, height: 2.46,
  wheelRadius: 0.38, wheelWidth: 0.25, track: 1.99, wheelbase: 3.26,
  driver: { x: -0.48, y: 1.0, z: 1.02, yaw: 0 },
  bodyCorner: 0.155, lamps: 'vertical',
  cabin: {
    beltHeight: 1.13, frontBase: 1.92, rearBase: -2.23, frontRoof: 1.23, rearRoof: -2.17,
    roofWidth: 0.84, roofRise: 0.09, glazing: 'cargo',
  },
};

export const ambulance: VehicleModel = {
  ...van, width: 2.14, depth: 4.78, height: 2.57,
  wheelRadius: 0.34, wheelWidth: 0.22, track: 1.88, wheelbase: 3.09,
  driver: { x: -0.44, y: 0.88, z: 1.05, yaw: 0 },
  cabin: {
    ...van.cabin, beltHeight: 1.05, frontBase: 1.98, frontRoof: 1.98, rearBase: -2.34, rearRoof: -2.34,
  },
};

const parked = [
  { id: 'sedan-east', model: sedan, color: '#268885', x: 10, y: 0.01, z: -2, yaw: Math.PI / 2 },
  { id: 'compact-west', model: compact, color: '#BC3943', x: -12, y: 0.01, z: -2, yaw: -Math.PI / 2 },
  { id: 'van-west', model: van, color: '#D9AE59', x: -18, y: 0.01, z: 2, yaw: Math.PI / 2 },
];

export interface Vehicle extends InteractionTarget {
  readonly kind: 'vehicle';
  readonly model: VehicleModel;
  readonly color: string;
  readonly collider: WallBox;
  readonly spawn: Pose;
  yaw: number;
  pitch: number;
  roll: number;
  lift: number;
  readonly suspension: number[];
  speed: number;
  airborne: boolean;
  verticalSpeed: number;
  steering: number;
  slipAngle: number;
  wheelAngle: number;
}

export function createVehicles(location: 'street' | 'island' = 'street'): Vehicle[] {
  const fleet = location === 'island' ? [
    ...parked.map((car, i) => ({ ...car, x: 22.8, z: 1 + i * 7, yaw: 0 })),
    { ...ambulanceSpawn, id: 'hospital-ambulance', model: ambulance, color: '#F3EEDB' },
  ] : parked;
  return fleet.map(({ id, model, color, ...pose }) => {
    const { width, depth, height } = model;
    return {
      id, color, ...pose, kind: 'vehicle', model,
      spawn: { ...pose }, collider: { ...pose, width, depth, height },
      pitch: 0, roll: 0, lift: 0, suspension: [0, 0, 0, 0],
      speed: 0, airborne: false, verticalSpeed: 0, steering: 0, slipAngle: 0, wheelAngle: 0,
    };
  });
}

export function syncVehicle(vehicle: Vehicle, surfaces: readonly WallBox[] = []): void {
  const { x, y, z, yaw } = vehicle;
  Object.assign(vehicle.collider, { x, y, z, yaw });
  const { track, wheelbase } = vehicle.model;
  const reach = Math.hypot(track, wheelbase) / 2;
  // На крутом скате дальняя ось может быть выше центра на целый метр.
  // Плоское перекрытие над машиной при этом остаётся потолком.
  const nearby = surfaces.filter(wall => {
    const bound = (wall.width + wall.depth) / 2 + reach;
    return Math.abs(x - wall.x) <= bound && Math.abs(z - wall.z) <= bound
      && (wall.surface === 'ramp' || wall.surface === 'slope' || wall.y + wall.height <= y + 0.2);
  });
  vehicle.pitch = vehicle.roll = vehicle.lift = 0;
  vehicle.suspension.fill(0);
  if (!nearby.length) return;

  // В полёте сохраняем наклон по профилю дороги, но не тянем колёса к земле.
  const gap = vehicle.airborne ? y - supportHeight(vehicle, nearby) : 0;
  function contact(i: number) {
    const side = i % 2 ? 1 : -1;
    const axle = i < 2 ? -1 : 1;
    const point = vehiclePoint(vehicle, side * track / 2, 0, axle * wheelbase / 2);
    return supportHeight({ ...point, y: y + reach }, nearby) - point.y + gap;
  }
  // Разность средних высот осей даёт продольный уклон, бортов — поперечный.
  // База машины сглаживает перелом профиля независимо от скорости и частоты кадров.
  const [rl, rr, fl, fr] = vehicle.suspension.map((_, i) => contact(i));
  vehicle.pitch = Math.atan((fl + fr - rl - rr) / (2 * wheelbase));
  vehicle.roll = Math.atan((rr + fr - rl - fl) * Math.cos(vehicle.pitch) / (2 * track));
  vehicle.lift = Math.max(-0.2, (rl + rr + fl + fr) / 4);
  // После поворота точки контакта сместились. Небольшой ход подвески
  // компенсирует остаток, когда четыре колеса оказались в разных плоскостях.
  const vertical = Math.cos(vehicle.pitch) * Math.cos(vehicle.roll);
  for (let i = 0; i < 4; i++) vehicle.suspension[i] = Math.max(-0.12, Math.min(0.08, contact(i) / vertical));
  // На последних сантиметрах перед касанием плавно гасим скорость сближения.
  if (vehicle.verticalSpeed < 0 && gap < 0.24) vehicle.lift -= gap * (1 - gap / 0.24) ** 2;
}

// Тот же порядок поворотов, что у корневого узла Babylon: крен, тангаж, курс.
export function vehiclePoint(vehicle: Vehicle, x: number, y: number, z: number, yaw = 0): Pose {
  const cos = Math.cos(vehicle.yaw);
  const sin = Math.sin(vehicle.yaw);
  const u = x * Math.cos(vehicle.roll) - y * Math.sin(vehicle.roll);
  const v = x * Math.sin(vehicle.roll) + y * Math.cos(vehicle.roll);
  const w = z * Math.cos(vehicle.pitch) - v * Math.sin(vehicle.pitch);
  return {
    x: vehicle.x + u * cos + w * sin,
    y: vehicle.y + vehicle.lift + v * Math.cos(vehicle.pitch) + z * Math.sin(vehicle.pitch),
    z: vehicle.z - u * sin + w * cos,
    yaw: vehicle.yaw + yaw,
  };
}

export function driverSeat(vehicle: Vehicle): Pose {
  const { x, y, z } = vehicle.model.driver;
  return vehiclePoint(vehicle, x, y, z);
}

export function exitPoints(vehicle: Vehicle): Pose[] {
  const side = vehicle.model.width / 2 + playerRadius + 0.08;
  return [-1, 1].map(sign => vehiclePoint(vehicle, sign * side, 0, vehicle.model.driver.z, sign * Math.PI / 2));
}
