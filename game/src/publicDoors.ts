import { blockBuildings } from './blocks';
import { createDoorLeaf } from './doors';
import { localBox } from './structures';

const vehicleEntrances = new Set([
  'town-hospital-ambulance', 'town-fire-engine', 'town-greasy-gary-garage',
  'town-frank-showroom', 'airport-hangar-apron',
]);

export function isVehicleEntrance(id: string) {
  return vehicleEntrances.has(id);
}

const serviceDoors = new Set(['town-motel', 'airport-tower', 'stables']);

export function createPublicDoors() {
  return blockBuildings.flatMap(({ id, entrances, rearEntrance, color }) => [...entrances, ...(rearEntrance ? [rearEntrance] : [])]
    .filter(entry => !isVehicleEntrance(entry.id))
    .map(entry => {
      const thickness = 0.24;
      const center = localBox(entry.at)(0, 0, thickness / 2, 0, 0, 0);
      // На посадке створка открывается к перрону по ходу выхода из терминала.
      if (entry === rearEntrance) center.yaw += Math.PI;
      const finish = serviceDoors.has(id) ? 'service' : 'storefront';
      // У вышки марш расположен слева от входа.
      const hingeSide = id === 'airport-tower' ? 'right' : 'left';
      return createDoorLeaf({ ...center, id: entry.id }, entry.width, entry.height, thickness, color, finish, hingeSide);
    }));
}
