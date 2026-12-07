import { bindFullscreen } from './fullscreen';
import { Engine } from '@babylonjs/core/Engines/engine';
import { actionLabel, createWorld, currentTarget, resetPlayer, step } from './game';
import { bindInput, createInput } from './input';
import { createLoop } from './loop';
import { createView } from './view';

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
const resetInput = bindInput(canvas, input, document.querySelector<HTMLElement>('#stick')!);
const loop = createLoop((seconds) => step(world, input.consume(), seconds));
const menu = document.querySelector('dialog')!;
const action = document.querySelector<HTMLButtonElement>('#action')!;
const label = action.querySelector('span')!;
action.addEventListener('click', () => input.interact());
document.querySelector('#menu')!.addEventListener('click', () => {
  resetInput();
  menu.returnValue = '';
  menu.showModal();
});
menu.addEventListener('close', () => {
  if (menu.returnValue === 'reset') resetPlayer(world);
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
  if (action.hidden !== !target) action.hidden = !target;
  const prompt = target ? actionLabel(target, world.player) : '';
  if (target && label.textContent !== prompt) label.textContent = prompt;
  view.scene.render();
});
