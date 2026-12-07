import type { World } from './game';

export function createCarCamera() {
  return { rearView: false, directionTime: 0, manualTime: 0, stoppedTime: 0 };
}

export function followCar(world: World, manual: boolean, seconds: number) {
  const car = world.driving;
  if (!car) return;
  const state = world.carCamera;
  // Короткая остановка при парковке не должна разворачивать камеру.
  state.stoppedTime = Math.abs(car.speed) < 0.1 ? state.stoppedTime + seconds : 0;
  if (state.stoppedTime >= 2) state.rearView = false;
  const switching = state.rearView ? car.speed > 0.7 : car.speed < -1.15;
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

  const delta = car.yaw + (state.rearView ? Math.PI : 0) - world.yaw;
  const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
  // Ограничиваем скорость большого разворота, малые поправки гасим экспоненциально.
  const correction = angle * (1 - Math.exp(-dt / 0.19));
  world.yaw += Math.max(-4.2 * dt, Math.min(4.2 * dt, correction));
  world.pitch += (0.32 - world.pitch) * (1 - Math.exp(-dt / 0.32));
}
