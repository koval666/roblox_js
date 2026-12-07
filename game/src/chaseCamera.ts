import type { World } from './game';

export function createChaseCamera() {
  return { rearView: false, directionTime: 0, manualTime: 0, stoppedTime: 0 };
}

export function followVehicle(world: World, manual: boolean, seconds: number) {
  const vehicle = world.driving ?? world.piloting;
  if (!vehicle) return;
  const state = world.chaseCamera;
  // Короткая остановка или зависание не должны разворачивать камеру.
  state.stoppedTime = Math.abs(vehicle.speed) < 0.1 ? state.stoppedTime + seconds : 0;
  if (state.stoppedTime >= 2) state.rearView = false;
  const switching = state.rearView ? vehicle.speed > 0.7 : vehicle.speed < -1.15;
  state.directionTime = switching ? state.directionTime + seconds : 0;
  if (state.directionTime >= (state.rearView ? 0.2 : 0.4) - 1e-9) {
    state.rearView = !state.rearView;
    state.directionTime = 0;
  }

  if (manual) {
    state.manualTime = 1.6;
    return;
  }
  const dt = Math.max(0, seconds - state.manualTime);
  state.manualTime = Math.max(0, state.manualTime - seconds);
  if (!dt) return;

  const delta = vehicle.yaw + (state.rearView ? Math.PI : 0) - world.yaw;
  const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
  // Ограничиваем скорость большого разворота, малые поправки гасим экспоненциально.
  const correction = angle * (1 - Math.exp(-dt / 0.19));
  world.yaw += Math.max(-4.2 * dt, Math.min(4.2 * dt, correction));
  world.pitch += (0.32 - world.pitch) * (1 - Math.exp(-dt / 0.32));
}
