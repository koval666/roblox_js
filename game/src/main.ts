import { bindFullscreen } from './fullscreen';
import { Engine } from '@babylonjs/core/Engines/engine';
import { actionLabel, createWorld, currentTarget, resetPlayer, step } from './game';
import { bindInput, createInput } from './input';
import { createLoop } from './loop';
import { createView } from './view';
import { recoverCar } from './driving';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const startup = document.querySelector<HTMLElement>('#startup')!;
bindFullscreen(document.querySelector<HTMLButtonElement>('#fullscreen')!, document.querySelector<HTMLElement>('#screen-hint')!);
if (!Engine.isSupported()) {
  startup.textContent = 'Не удалось включить WebGL. Проверьте аппаратное ускорение или откройте игру в другом браузере.';
  throw new Error('WebGL unavailable');
}
const engine = new Engine(canvas, true);
const world = createWorld();
performance.mark('models-start');
const view = createView(engine, world);
performance.mark('models-ready');
performance.measure('models', 'models-start', 'models-ready');

const input = createInput();
const stick = document.querySelector<HTMLElement>('#stick')!;
const drive = document.querySelector<HTMLElement>('#drive')!;
const speed = drive.querySelector('output')!;
const recover = document.querySelector<HTMLButtonElement>('[value="recover"]')!;
const { reset: resetInput, resetControls } = bindInput(canvas, input, stick, Array.from(drive.querySelectorAll<HTMLElement>('[data-drive]')));
const loop = createLoop((seconds) => {
  const car = world.driving;
  step(world, input.consume(!!car), seconds);
  if (car !== world.driving) {
    resetControls();
    drive.hidden = recover.hidden = !world.driving;
    stick.hidden = !!world.driving;
  }
});
const menu = document.querySelector('dialog')!;
const notice = menu.querySelector('p')!;
const action = document.querySelector<HTMLButtonElement>('#action')!;
const label = action.querySelector('span')!;
action.addEventListener('click', () => input.interact());
document.querySelector('#menu')!.addEventListener('click', () => {
  resetInput();
  menu.returnValue = '';
  notice.hidden = true;
  menu.showModal();
});
menu.addEventListener('close', () => {
  if (menu.returnValue === 'recover' && !recoverCar(world)) {
    notice.hidden = false;
    menu.returnValue = '';
    menu.showModal();
    return;
  }
  if (menu.returnValue === 'reset') {
    resetPlayer(world);
    drive.hidden = recover.hidden = true;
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
  startup.remove();
  performance.mark('playable');
});
engine.runRenderLoop(() => {
  if (document.hidden || menu.open) return;
  loop.frame(performance.now());
  const target = currentTarget(world);
  view.sync(target);
  if (world.driving) {
    const value = Math.round(world.driving.speed * 3.6) + ' км/ч';
    if (speed.value !== value) speed.value = value;
  }
  if (action.hidden !== !target) action.hidden = !target;
  const prompt = target ? actionLabel(target, world) : '';
  if (target && label.textContent !== prompt) label.textContent = prompt;
  view.scene.render();
});
