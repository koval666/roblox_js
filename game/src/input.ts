import type { Actions } from './game';

export function createInput() {
  const held = new Set<string>();
  let look = 0;
  let interactions = 0;

  function press(code: string) {
    if (code === 'KeyE' && !held.has(code)) interactions++;
    held.add(code);
  }

  function consume(): Actions {
    const down = (key: string, arrow: string) => Number(held.has(key) || held.has(arrow));
    const x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft');
    const z = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown');
    const length = Math.max(1, Math.hypot(x, z));
    const actions = { moveX: x / length, moveZ: z / length, look, interactions };
    look = interactions = 0;
    return actions;
  }

  function reset() {
    held.clear();
    look = interactions = 0;
  }

  return {
    press, consume, reset,
    release(code: string) { held.delete(code); },
    orbit(radians: number) { look += radians; },
  };
}

export function bindInput(canvas: HTMLCanvasElement, input: ReturnType<typeof createInput>) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.matches('input, textarea, select'))) return;
    input.press(event.code);
  });
  window.addEventListener('keyup', (event) => input.release(event.code));

  let pointer: number | undefined;
  let previousX = 0;
  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    previousX = event.clientX;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer || !canvas.hasPointerCapture(pointer)) return;
    input.orbit((event.clientX - previousX) * Math.PI / canvas.clientWidth);
    previousX = event.clientX;
  });
  function reset() {
    pointer = undefined;
    input.reset();
  }
  window.addEventListener('blur', reset);
  return reset;
}
