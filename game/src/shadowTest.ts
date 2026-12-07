import type { Engine } from '@babylonjs/core/Engines/engine';
import { enterCar } from './driving';
import type { World } from './game';
import { withoutTransportShadows } from './transportShadow';
import { syncVehicle } from './vehicles';
import type { createView } from './view';

export function frameStats(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = (sorted[mid] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2;
  const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1];
  return `медиана ${median.toFixed(1)} мс, p95 ${p95.toFixed(1)} мс (${sorted.length} кадров)`;
}

export function compareShadows(engine: Engine, world: World, view: ReturnType<typeof createView>) {
  const { scene } = view;
  const [car] = world.vehicles;
  enterCar(world, car);
  const panel = document.createElement('section');
  panel.id = 'shadow-test';
  const title = document.createElement('strong');
  const result = document.createElement('div');
  const back = document.createElement('a');
  back.href = './';
  back.textContent = 'Открыть игру';
  panel.append(title, result, back);
  document.body.append(panel);

  let start = 0, previous = 0, pass = 0;
  const samples: number[] = [];
  const reset = () => { start = 0; };
  document.addEventListener('visibilitychange', reset);
  window.addEventListener('resize', reset);
  function frame() {
    if (document.hidden) return;
    const now = performance.now();
    if (!start) {
      start = previous = now;
      samples.length = 0;
      if (pass === 0) withoutTransportShadows.add(scene);
      else withoutTransportShadows.delete(scene);
      title.textContent = pass === 0 ? 'Проезд 1 из 2 · без теней транспорта' : 'Проезд 2 из 2 · с тенями транспорта';
    }
    // Одинаковый маршрут вдоль площади. Измеряем только после двух секунд прогрева.
    const elapsed = now - start;
    car.x = 29;
    car.z = -24 + Math.min(elapsed, 10000) * 0.01;
    syncVehicle(car, world.surfaces);
    view.sync();
    scene.render();
    if (previous - start >= 2000) samples.push(now - previous);
    previous = now;
    if (elapsed < 10000 || !samples.length) return;
    result.append(document.createTextNode((pass ? 'С тенями — ' : 'Без теней — ') + frameStats(samples)), document.createElement('br'));
    if (++pass === 1) return reset();
    engine.stopRenderLoop(frame);
    document.removeEventListener('visibilitychange', reset);
    window.removeEventListener('resize', reset);
    title.textContent = 'Время кадра на проспекте';
  }
  engine.runRenderLoop(frame);
}
