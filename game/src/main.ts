import { bindFullscreen } from './fullscreen';
import { Engine } from '@babylonjs/core/Engines/engine';
import { actionLabel, createWorld, currentTarget, resetPlayer, step } from './game';
import { bindInput, createInput } from './input';
import { createLoop } from './loop';
import { createView } from './view';
import { recoverCar } from './driving';
import { recoverFlight } from './flight';
import { depart, stations } from './metro';
import { bindMetroPanel } from './metroPanel';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const startup = document.querySelector<HTMLElement>('#startup')!;
const progress = startup.querySelector('progress')!;
const startupLabel = startup.querySelector('span')!;

function loading(completed: number, label: string) {
  progress.value = completed;
  startupLabel.textContent = label;
  // Даём браузеру отрисовать этап до следующей синхронной части запуска.
  return new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

await loading(1, 'Запускаем движок…');
bindFullscreen(document.querySelector<HTMLButtonElement>('#fullscreen')!, document.querySelector<HTMLElement>('#screen-hint')!);
if (!Engine.isSupported()) {
  startup.textContent = 'Не удалось включить WebGL. Проверьте аппаратное ускорение или откройте игру в другом браузере.';
  throw new Error('WebGL unavailable');
}
const engine = new Engine(canvas, true);
await loading(2, 'Готовим карту…');
const world = createWorld(new URLSearchParams(location.search).has('street') ? 'street' : 'island');
await loading(3, 'Создаём модели…');
performance.mark('models-start');
const view = createView(engine, world);
performance.mark('models-ready');
performance.measure('models', 'models-start', 'models-ready');
await loading(4, 'Рисуем первый кадр…');

const input = createInput();
const stick = document.querySelector<HTMLElement>('#stick')!;
const drive = document.querySelector<HTMLElement>('#drive')!;
const flight = document.querySelector<HTMLElement>('#flight')!;
const altitude = flight.querySelector('output')!;
const speed = drive.querySelector('output')!;
const recover = document.querySelector<HTMLButtonElement>('[value="recover"]')!;
const controls = Array.from(document.querySelectorAll<HTMLElement>('[data-drive], [data-hold]'));
const { reset: resetInput, resetControls } = bindInput(canvas, input, stick, controls);
const loop = createLoop((seconds) => {
  const car = world.driving;
  const rest = world.player.rest;
  const resets = world.resets;
  const pilot = world.piloting;
  const exitBlocked = world.exitBlocked;
  const actions = input.consume(!!car, !!pilot);
  if (rest) actions.run = false;
  step(world, actions, seconds);
  if (car !== world.driving || pilot !== world.piloting || rest !== world.player.rest || resets !== world.resets
    || (car && !exitBlocked && world.exitBlocked)) {
    resetControls();
  }
  if (car !== world.driving || pilot !== world.piloting) {
    drive.hidden = !world.driving;
    flight.hidden = !world.piloting;
    recover.hidden = !world.driving && !world.piloting;
    recover.textContent = world.piloting ? 'Вернуть вертолёт на площадку' : 'Вернуть машину на дорогу';
    stick.hidden = !!world.driving;
  }
});
const menu = document.querySelector('dialog')!;
const syncMetro = bindMetroPanel(id => {
  if (!menu.open) depart(world, id);
});
const notice = menu.querySelector('p')!;
const action = document.querySelector<HTMLButtonElement>('#action')!;
const jump = document.querySelector<HTMLButtonElement>('#jump')!;
const run = document.querySelector<HTMLButtonElement>('#run')!;
jump.addEventListener('pointerdown', event => {
  if (event.button === 0) input.jump();
});
jump.addEventListener('click', event => {
  if (event.detail === 0) input.jump();
});
const label = action.querySelector('span')!;
action.addEventListener('click', event => {
  // Указатель уже сработал на pointerdown. Повторный клик после выхода снова посадил бы игрока.
  if (event.detail === 0) input.interact();
});
document.querySelector('#menu')!.addEventListener('click', () => {
  resetInput();
  menu.returnValue = '';
  notice.hidden = true;
  menu.showModal();
});
menu.addEventListener('close', () => {
  if (menu.returnValue === 'recover' && !(world.piloting ? recoverFlight(world) : recoverCar(world))) {
    notice.textContent = world.piloting ? 'Нет свободной площадки для вертолёта.' : 'Нет свободного места для машины. Можно вернуться пешком к началу улицы.';
    notice.hidden = false;
    menu.returnValue = '';
    menu.showModal();
    return;
  }
  if (menu.returnValue === 'reset') {
    resetPlayer(world);
    drive.hidden = flight.hidden = recover.hidden = true;
    stick.hidden = false;
  }
  resetInput();
  loop.reset();
});
document.addEventListener('visibilitychange', () => {
  resetInput();
  loop.reset();
});
const resize = new ResizeObserver(() => engine.resize());
resize.observe(canvas);
view.scene.onAfterRenderObservable.addOnce(() => {
  progress.value = progress.max;
  startup.remove();
  performance.mark('playable');
});
if (world.location === 'island' && new URLSearchParams(location.search).has('shadow-test')) {
  const { compareShadows } = await import('./shadowTest');
  compareShadows(engine, world, view);
} else engine.runRenderLoop(() => {
  if (document.hidden || menu.open) return;
  const seconds = loop.frame(performance.now());
  const target = currentTarget(world);
  const { station, ride, arrived } = world.metro;
  syncMetro(world.player.rest ? (ride?.from ?? station)?.name : undefined,
    stations, ride?.to.name, ride?.progress ?? 0, !!arrived);
  const hideFootControls = !!(world.driving || world.piloting || world.player.rest || world.player.swimming);
  if (jump.hidden !== hideFootControls) jump.hidden = run.hidden = hideFootControls;
  view.sync(target, seconds);
  if (world.piloting) {
    const hint = matchMedia('(any-pointer: coarse)').matches ? '' : ' · Пробел ↑  Q ↓';
    const value = Math.round(world.piloting.y) + ' м' + hint;
    if (altitude.value !== value) altitude.value = value;
  }
  if (world.driving) {
    const value = Math.round(world.driving.speed * 3.6) + ' км/ч';
    if (speed.value !== value) speed.value = value;
  }
  if (action.hidden !== !target) action.hidden = !target;
  const prompt = target ? actionLabel(target, world) : '';
  if (target && label.textContent !== prompt) label.textContent = prompt;
  view.scene.render();
});
