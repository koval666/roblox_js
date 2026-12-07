import { entrances } from './metroEntrances';
import { createPlatform } from './platform';
import { startRest } from './rest';
import { landingClear } from './roofs';
import { localBox } from './structures';
import type { World } from './game';

export const stations = entrances.map(entrance => {
  const { id, name, color, x, z } = entrance;
  const platform = createPlatform(id, name, color, x, z);
  const at = localBox(entrance);
  const exits = [0, -1.7, 1.7].map(offset => {
    const { x, y, z } = at(offset, 0, -1.8, 0, 0, 0);
    return { x, y, z, yaw: entrance.yaw + Math.PI };
  });
  const down = { kind: 'metro' as const, id: id + '-down', stationId: id,
    x, y: entrance.y + 1.2, z };
  const up = { kind: 'metro' as const, id: id + '-up', stationId: id,
    x, y: platform.y + 1.2, z: z - 5 };
  return { ...platform, exits, down, up };
});

type Station = typeof stations[number];
type Ride = { from: Station; to: Station; progress: number; seat: number };

export interface MetroState {
  station?: Station;
  ride?: Ride;
  arrived?: boolean;
}

export function usePassage(world: World, stationId: string) {
  const { metro, player } = world;
  const station = stations.find(s => s.id === stationId);
  if (!station || (metro.station && metro.station !== station)) return;
  const target = metro.station
    ? station.exits.find(at => landingClear(at, world.walls))
    : { x: station.x, y: station.y, z: station.z - 3, yaw: 0 };
  if (!target) return;
  metro.station = metro.station ? undefined : station;
  metro.arrived = false;
  Object.assign(player, target, { walkDistance: 0, verticalSpeed: 0, grounded: true });
  world.yaw = target.yaw;
  world.pitch = 0.14;
}

export function depart(world: World, id: string) {
  const { station: from, ride, arrived } = world.metro;
  const to = stations.find(s => s.id === id);
  if (!from || !to || from === to || ride || arrived || !world.player.rest) return;
  const seat = from.seats.indexOf(world.player.rest);
  if (seat < 0) return;
  world.metro.ride = { from, to, seat, progress: 0 };
}

export function advanceRide(world: World, seconds: number) {
  const { metro, player } = world;
  const ride = metro.ride!;
  ride.progress = Math.min(1, ride.progress + seconds / 3);
  // В середине поездки за закрытыми дверями меняется платформа.
  if (ride.progress >= 0.5 && metro.station !== ride.to) {
    metro.station = ride.to;
    player.rest = ride.to.seats[ride.seat];
    startRest(player, player.rest);
  }
  if (ride.progress >= 1 - 1e-9) {
    metro.ride = undefined;
    metro.arrived = true;
  }
}
