import { Engine } from '@babylonjs/core/Engines/engine';
import { createWorld, step } from './game';
import { bindInput, createInput } from './input';
import { createLoop } from './loop';
import { createView } from './view';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const engine = new Engine(canvas, true);
const world = createWorld();
const view = createView(engine, world);

const input = createInput();
const resetInput = bindInput(canvas, input);
const loop = createLoop((seconds) => step(world, input.consume(), seconds));
document.addEventListener('visibilitychange', () => {
  resetInput();
  loop.reset();
});
const resize = new ResizeObserver(() => engine.resize());
resize.observe(canvas);
engine.runRenderLoop(() => {
  if (document.hidden) return;
  loop.frame(performance.now());
  view.sync();
  view.scene.render();
});
