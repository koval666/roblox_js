import { afterEach, expect, test, vi } from 'vitest';
import { bindInput, createInput } from './input';

afterEach(() => vi.unstubAllGlobals());

function setup() {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  function surface() {
    const pointers = new Set<number>();
    return Object.assign(new EventTarget(), {
      clientWidth: 400, clientHeight: 800,
      getBoundingClientRect: () => ({ left: 10, top: 100, width: 100 }),
      style: { setProperty: vi.fn(), removeProperty: vi.fn() },
      setPointerCapture: (id: number) => pointers.add(id),
      hasPointerCapture: (id: number) => pointers.has(id),
      releasePointerCapture: (id: number) => pointers.delete(id),
    });
  }
  const canvas = surface();
  const stick = surface();
  const input = createInput();
  const gas = Object.assign(surface(), { dataset: { drive: 'gas' } });
  const left = Object.assign(surface(), { dataset: { drive: 'left' } });
  const handbrake = Object.assign(surface(), { dataset: { drive: 'handbrake' } });
  const run = Object.assign(surface(), { dataset: { hold: 'run' } });
  const action = Object.assign(surface(), { dataset: { hold: 'action' } });
  const bindings = bindInput(canvas as unknown as HTMLCanvasElement, input, stick as unknown as HTMLElement,
    [gas, left, handbrake, run, action] as unknown as HTMLElement[]);
  return { canvas, stick, input, gas, left, handbrake, run, action, ...bindings };
}

function touch(target: EventTarget, type: string, pointerId: number, clientX = 0, clientY = 0) {
  target.dispatchEvent(Object.assign(new Event(type), { pointerId, clientX, clientY, pointerType: 'touch', button: 0 }));
}

test.each([
  [390, 844, 'touch', 2], [844, 390, 'touch', 2],
  [768, 1024, 'touch', 1], [1024, 768, 'touch', 1], [390, 844, 'mouse', 1],
] as const)('обзор на экране %i × %i, %s', (width, height, pointerType, gain) => {
  const { canvas, input } = setup();
  Object.assign(canvas, { clientWidth: width, clientHeight: height });
  for (const driving of [false, true]) {
    for (const [type, delta] of [['pointerdown', 0], ['pointermove', 80], ['pointerup', 80]] as const) {
      canvas.dispatchEvent(Object.assign(new Event(type), {
        pointerId: 1, pointerType, button: 0, clientX: width / 2 + delta, clientY: 100 + delta,
      }));
    }
    const { look, tilt } = input.consume(driving);
    expect(look).toBeCloseTo(80 * Math.PI * gain / width);
    expect(tilt).toBeCloseTo(80 * Math.PI / width);
  }
});

test.each(['pointerup', 'pointercancel', 'lostpointercapture'])('%s завершает бег независимо от стика и обзора', end => {
  const { input, stick, run, canvas } = setup();
  touch(stick, 'pointerdown', 1, 60, 120);
  touch(run, 'pointerdown', 2, 300, 100);
  touch(run, 'pointermove', 2, 200, 100);
  input.jump();
  expect(input.consume()).toMatchObject({ moveZ: 1, run: true, look: expect.closeTo(-Math.PI / 2), jump: true });
  touch(canvas, 'pointerdown', 3, 300, 100);
  touch(canvas, 'pointermove', 3, 400, 100);
  expect(input.consume()).toMatchObject({ moveZ: 1, run: true, look: expect.closeTo(Math.PI / 2), jump: false });
  touch(run, end, 2);
  touch(canvas, 'pointermove', 3, 300, 100);
  expect(input.consume()).toMatchObject({ moveZ: 1, run: false, look: expect.closeTo(-Math.PI / 2) });
});

test('обе клавиши Shift и кнопка независимы, посадка, меню и потеря фокуса сбрасывают бег', () => {
  const { input, run, reset, resetControls } = setup();
  input.press('ShiftLeft');
  input.press('ShiftRight');
  input.release('ShiftLeft');
  expect(input.consume().run).toBe(true);
  touch(run, 'pointerdown', 2);
  input.release('ShiftRight');
  expect(input.consume().run).toBe(true);
  expect(input.consume(true).run).toBe(false);
  for (const clear of [resetControls, reset, () => window.dispatchEvent(new Event('blur'))]) {
    input.press('ShiftLeft');
    touch(run, 'pointerdown', 2);
    clear();
    expect(run.hasPointerCapture(2)).toBe(false);
    expect(input.consume().run).toBe(false);
  }
});

test('педаль и руль независимы, отмена жеста и потеря фокуса сбрасывают ввод', () => {
  const { input, gas, left } = setup();
  touch(gas, 'pointerdown', 1);
  touch(left, 'pointerdown', 2);
  expect(input.consume(true)).toMatchObject({ moveX: -1, moveZ: 1 });
  touch(left, 'pointercancel', 2);
  expect(input.consume(true)).toMatchObject({ moveX: 0, moveZ: 1 });
  window.dispatchEvent(new Event('blur'));
  expect(input.consume(true)).toMatchObject({ moveX: 0, moveZ: 0 });
  expect(gas.hasPointerCapture(1)).toBe(false);
});

test('ручник можно держать вместе с газом и рулём, потеря фокуса отпускает кнопку и пробел', () => {
  const { input, gas, left, handbrake } = setup();
  touch(gas, 'pointerdown', 1);
  touch(left, 'pointerdown', 2);
  touch(handbrake, 'pointerdown', 3);
  expect(input.consume(true)).toMatchObject({ moveX: -1, moveZ: 1, handbrake: true, jump: false });
  expect(input.consume(true).handbrake).toBe(true);
  touch(handbrake, 'pointercancel', 3);
  expect(input.consume(true)).toMatchObject({ moveX: -1, moveZ: 1, handbrake: false });
  input.press('Space');
  touch(handbrake, 'pointerdown', 4);
  touch(handbrake, 'pointerup', 4);
  expect(input.consume(true)).toMatchObject({ handbrake: true, jump: false });
  touch(handbrake, 'pointerdown', 5);
  window.dispatchEvent(new Event('blur'));
  expect(handbrake.hasPointerCapture(5)).toBe(false);
  expect(input.consume(true)).toMatchObject({ moveX: 0, moveZ: 0, handbrake: false, jump: false });
});

test('при посадке и выходе сбрасываются движения и касания, обзор мышью сохраняется', () => {
  const { canvas, stick, input, gas, resetControls } = setup();
  const exitPointerLock = vi.fn();
  Object.assign(document, { pointerLockElement: canvas, exitPointerLock });
  touch(stick, 'pointerdown', 1, 60, 120);
  input.press('KeyA');
  resetControls();
  expect(stick.hasPointerCapture(1)).toBe(false);
  expect(input.consume(true)).toMatchObject({ moveX: 0, moveZ: 0 });
  touch(gas, 'pointerdown', 2);
  resetControls();
  expect(gas.hasPointerCapture(2)).toBe(false);
  expect(input.consume()).toMatchObject({ moveX: 0, moveZ: 0 });
  expect(exitPointerLock).not.toHaveBeenCalled();
  window.dispatchEvent(new Event('blur'));
  expect(exitPointerLock).toHaveBeenCalledOnce();
});

test('руль и газ с клавиатуры независимы, в пешем режиме диагональ нормируется', () => {
  const input = createInput();
  input.press('KeyW');
  input.press('ArrowRight');
  expect(input.consume(true)).toMatchObject({ moveX: 1, moveZ: 1 });
  expect(input.consume().moveX).toBeCloseTo(Math.SQRT1_2);
});

test('прыжок срабатывает один раз и не мешает ходьбе и обзору', () => {
  const input = createInput();
  input.press('Space');
  expect(input.consume().jump).toBe(true);
  input.press('Space');
  expect(input.consume().jump).toBe(false);
  input.release('Space');
  input.setStick(0, 1);
  input.orbit(0.3);
  input.jump();
  expect(input.consume()).toMatchObject({ jump: true, moveZ: 1, look: 0.3 });
  input.jump();
  input.reset();
  expect(input.consume().jump).toBe(false);
});

test('в кабине удержание пробела поднимает вертолёт без прыжка, потеря фокуса отменяет команды', () => {
  const { input } = setup();
  input.press('Space');
  input.press('KeyA');
  input.press('ShiftLeft');
  expect(input.consume(false, true)).toMatchObject({ lift: 1, moveX: -1, jump: false, run: false, handbrake: false });
  expect(input.consume(false, true).lift).toBe(1);
  input.press('KeyQ');
  expect(input.consume(false, true).lift).toBe(0);
  input.release('Space');
  expect(input.consume(false, true).lift).toBe(-1);
  window.dispatchEvent(new Event('blur'));
  expect(input.consume(false, true)).toMatchObject({ moveX: 0, lift: 0 });
  expect(input.consume()).toMatchObject({ jump: false, run: false });
});

test.each(['pointerup', 'pointercancel', 'lostpointercapture'])('%s отменяет удержание выхода, оставляя газ', end => {
  const { input, gas, action } = setup();
  touch(gas, 'pointerdown', 1);
  touch(action, 'pointerdown', 2);
  expect(input.consume(true)).toMatchObject({ moveZ: 1, exitHeld: true, interactions: 1 });
  expect(input.consume(true)).toMatchObject({ exitHeld: true, interactions: 0 });
  touch(action, end, 2);
  expect(input.consume(true)).toMatchObject({ moveZ: 1, exitHeld: false, interactions: 0 });
});

test('сброс управления и потеря фокуса отменяют удержание выхода на кнопке и клавиатуре', () => {
  const { input, action, resetControls } = setup();
  for (const clear of [resetControls, () => window.dispatchEvent(new Event('blur'))]) {
    input.press('KeyE');
    touch(action, 'pointerdown', 2);
    expect(input.consume(true).exitHeld).toBe(true);
    clear();
    expect(action.hasPointerCapture(2)).toBe(false);
    expect(input.consume(true)).toMatchObject({ exitHeld: false, interactions: 0 });
  }
});

test('нажатие кнопки действия и клавиши E попадают в одну очередь и не меняют обзор', () => {
  const input = createInput();
  input.interact();
  input.press('KeyE');
  input.release('KeyE');
  expect(input.consume()).toMatchObject({ interactions: 2, look: 0, tilt: 0 });
  expect(input.consume().interactions).toBe(0);
});

test('слабое отклонение стика сохраняется, диагональ и клавиатура не превышают полную скорость', () => {
  const { stick, input } = setup();
  touch(stick, 'pointerdown', 1, 60, 135);
  expect(input.consume().moveZ).toBe(0.5);
  expect(input.consume().moveZ).toBe(0.5);
  touch(stick, 'pointermove', 1, 160, 50);
  expect(input.consume().moveX).toBeCloseTo(Math.SQRT1_2);
  input.press('KeyD');
  const { moveX, moveZ } = input.consume();
  expect(Math.hypot(moveX, moveZ)).toBeCloseTo(1);
  touch(stick, 'pointerup', 1);
  expect(input.consume()).toMatchObject({ moveX: 1, moveZ: 0 });
});

test.each(['pointerup', 'pointercancel', 'lostpointercapture'])('%s завершает только свой жест', (end) => {
  const { canvas, stick, input } = setup();
  touch(stick, 'pointerdown', 1, 60, 120);
  touch(canvas, 'pointerdown', 2, 300, 100);
  touch(canvas, 'pointermove', 2, 100, 200);
  const moving = input.consume();
  expect(moving.moveZ).toBe(1);
  expect(moving.look).toBeCloseTo(-Math.PI);
  expect(moving.tilt).toBeCloseTo(Math.PI / 4);
  touch(canvas, end, 2);
  touch(canvas, 'pointermove', 2, 200, 100);
  expect(input.consume()).toMatchObject({ moveZ: 1, look: 0, tilt: 0 });
  touch(canvas, 'pointerdown', 3, 300, 100);
  touch(stick, end, 1);
  touch(canvas, 'pointermove', 3, 200, 100);
  const stationary = input.consume();
  expect(stationary.moveZ).toBe(0);
  expect(stationary.look).toBeCloseTo(-Math.PI / 2);
});

test('лишние касания игнорируются, поворот сбрасывает жесты, потеря фокуса сбрасывает весь ввод', () => {
  const { canvas, stick, input } = setup();
  touch(canvas, 'pointerdown', 1, 20, 10);
  touch(canvas, 'pointermove', 1, 300, 10);
  touch(canvas, 'pointerdown', 2, 300, 100);
  touch(stick, 'pointerdown', 3, 60, 120);
  touch(stick, 'pointerdown', 4, 60, 180);
  touch(stick, 'pointerup', 4);
  expect(input.consume()).toMatchObject({ moveZ: 1, look: 0 });
  input.press('KeyA');
  window.dispatchEvent(new Event('resize'));
  expect(canvas.hasPointerCapture(2)).toBe(false);
  expect(stick.hasPointerCapture(3)).toBe(false);
  touch(canvas, 'pointermove', 2, 200, 100);
  touch(stick, 'pointermove', 3, 60, 120);
  expect(input.consume()).toMatchObject({ moveX: -1, moveZ: 0, look: 0 });
  window.dispatchEvent(new Event('blur'));
  expect(input.consume().moveX).toBe(0);
});
