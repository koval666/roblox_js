import { playerRadius } from './collision';
import type { InteractionTarget } from './interaction';
import type { Pose } from './map';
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
  speed: number;
  steering: number;
  slipAngle: number;
  wheelAngle: number;
}

export function createVehicles(): Vehicle[] {
  return parked.map(({ id, model, color, ...pose }) => {
    const { width, depth, height } = model;
    return {
      id, color, ...pose, kind: 'vehicle', model,
      spawn: { ...pose }, collider: { ...pose, width, depth, height },
      speed: 0, steering: 0, slipAngle: 0, wheelAngle: 0,
    };
  });
}

export function syncVehicle(vehicle: Vehicle): void {
  const { x, y, z, yaw } = vehicle;
  Object.assign(vehicle.collider, { x, y, z, yaw });
}

function worldPose(vehicle: Vehicle, local: Readonly<Pose>): Pose {
  const cos = Math.cos(vehicle.yaw);
  const sin = Math.sin(vehicle.yaw);
  return {
    x: vehicle.x + local.x * cos + local.z * sin,
    y: vehicle.y + local.y,
    z: vehicle.z - local.x * sin + local.z * cos,
    yaw: vehicle.yaw + local.yaw,
  };
}

export function driverSeat(vehicle: Vehicle): Pose {
  return worldPose(vehicle, vehicle.model.driver);
}

export function exitPoints(vehicle: Vehicle): Pose[] {
  const side = vehicle.model.width / 2 + playerRadius + 0.08;
  return [-1, 1].map(sign => worldPose(vehicle, {
    x: sign * side, y: 0, z: vehicle.model.driver.z, yaw: sign * Math.PI / 2,
  }));
}
