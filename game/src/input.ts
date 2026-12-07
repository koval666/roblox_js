import type { Actions } from './game';

export function createInput() {
  const held = new Set<string>();
  let stickX = 0;
  let stickZ = 0;
  let look = 0;
  let tilt = 0;
  let interactions = 0;
  let jump = false;

  function press(code: string) {
    if ((code === 'KeyE' || code === 'action') && !held.has(code)) interactions++;
    if (code === 'Space' && !held.has(code)) jump = true;
    held.add(code);
  }

  function consume(driving = false, piloting = false): Actions {
    const down = (key: string, arrow: string, control: string) => Number(held.has(key) || held.has(arrow) || held.has(control));
    const x = stickX + down('KeyD', 'ArrowRight', 'right') - down('KeyA', 'ArrowLeft', 'left');
    const z = stickZ + down('KeyW', 'ArrowUp', 'gas') - down('KeyS', 'ArrowDown', 'reverse');
    const length = driving ? 1 : Math.max(1, Math.hypot(x, z));
    const actions = {
      moveX: x / length, moveZ: z / length, look, tilt, interactions,
      jump: !driving && !piloting && jump,
      run: !driving && !piloting && (held.has('ShiftLeft') || held.has('ShiftRight') || held.has('run')),
      lift: piloting ? down('Space', 'KeyR', 'climb') - down('KeyQ', 'KeyF', 'descend') : 0,
      handbrake: driving && (held.has('Space') || held.has('handbrake')),
      exitHeld: driving && (held.has('KeyE') || held.has('action')),
    };
    jump = false;
    look = tilt = interactions = 0;
    return actions;
  }

  function reset() {
    held.clear();
    jump = false;
    stickX = stickZ = 0;
    look = tilt = interactions = 0;
  }

  return {
    press, consume, reset,
    interact() { interactions++; },
    jump() { jump = true; },
    setStick(x: number, z: number) {
      stickX = x;
      stickZ = z;
    },
    release(code: string) { held.delete(code); },
    orbit(yaw: number, pitch = 0) {
      look += yaw;
      tilt += pitch;
    },
  };
}

export function bindInput(canvas: HTMLCanvasElement, input: ReturnType<typeof createInput>, stick: HTMLElement,
  controls: readonly HTMLElement[] = []) {
  const touches = new Map<number, HTMLElement>();
  let drag: PointerEvent | undefined;
  const controlCode = (button: HTMLElement) => button.dataset.hold ?? button.dataset.drive!;
  for (const button of controls) {
    const code = controlCode(button);
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      button.setPointerCapture(event.pointerId);
      touches.set(event.pointerId, button);
      input.press(code);
      // Поворот с кнопки бега оставляет свободным палец для прыжка.
      if (code === 'run' && !drag) drag = event;
    });
    if (code === 'run') button.addEventListener('pointermove', moveDrag);
    function release(event: PointerEvent) {
      if (touches.get(event.pointerId) !== button) return;
      endDrag(event);
      touches.delete(event.pointerId);
      if (![...touches.values()].includes(button)) input.release(code);
    }
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  }
  window.addEventListener('keydown', (event) => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.matches('input, textarea, select'))) return;
    if (event.code === 'Space') {
      if (event.target instanceof HTMLElement && event.target.closest('dialog')) return;
      event.preventDefault();
    }
    if (event.code === 'Escape') {
      reset();
      return;
    }
    input.press(event.code);
  });
  window.addEventListener('keyup', (event) => input.release(event.code));

  let stickId: number | undefined;
  function moveStick(event: PointerEvent) {
    if (event.pointerId !== stickId) return;
    const { left, top, width } = stick.getBoundingClientRect();
    const dx = event.clientX - left - width / 2;
    const dy = event.clientY - top - width / 2;
    // Ход ручки совпадает с отступом в #stick::before.
    const radius = width * 0.3;
    const length = Math.max(radius, Math.hypot(dx, dy), 1);
    input.setStick(dx / length, -dy / length);
    stick.style.setProperty('--x', `${radius * dx / length}px`);
    stick.style.setProperty('--y', `${radius * dy / length}px`);
  }
  stick.addEventListener('pointerdown', (event) => {
    if (stickId !== undefined || event.pointerType !== 'touch') return;
    stick.setPointerCapture(event.pointerId);
    stickId = event.pointerId;
    moveStick(event);
  });
  stick.addEventListener('pointermove', moveStick);
  function clearStick() {
    if (stickId === undefined) return;
    if (stick.hasPointerCapture(stickId)) stick.releasePointerCapture(stickId);
    stickId = undefined;
    input.setStick(0, 0);
    stick.style.removeProperty('--x');
    stick.style.removeProperty('--y');
  }
  function endStick(event: PointerEvent) {
    if (event.pointerId === stickId) clearStick();
  }
  stick.addEventListener('pointerup', endStick);
  stick.addEventListener('pointercancel', endStick);
  stick.addEventListener('lostpointercapture', endStick);

  function rotate(dx: number, dy: number, touch = false) {
    const scale = Math.PI / Math.max(1, canvas.clientWidth);
    // Короткая сторона игрового поля не меняется при повороте телефона.
    const phone = touch && Math.min(canvas.clientWidth, canvas.clientHeight) < 600;
    input.orbit(dx * scale * (phone ? 2 : 1), dy * scale);
  }

  canvas.addEventListener('pointerdown', async (event) => {
    if (event.button !== 0 || document.pointerLockElement === canvas) return;
    if (drag && !touches.has(drag.pointerId)) return;
    if (event.pointerType === 'touch' && event.clientX < canvas.clientWidth / 2) return;
    canvas.setPointerCapture(event.pointerId);
    drag = event;
    if (event.pointerType === 'mouse') {
      try {
        await canvas.requestPointerLock?.();
      } catch {
        // При отказе браузера продолжаем обзор перетаскиванием.
      }
    }
  });
  function moveDrag(event: PointerEvent) {
    if (event.pointerId !== drag?.pointerId || document.pointerLockElement === canvas) return;
    rotate(event.clientX - drag.clientX, event.clientY - drag.clientY, event.pointerType === 'touch');
    drag = event;
  }
  canvas.addEventListener('pointermove', moveDrag);
  function endDrag(event: PointerEvent) {
    if (event.pointerId === drag?.pointerId) drag = undefined;
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  document.addEventListener('mousemove', (event) => {
    if (document.pointerLockElement === canvas) rotate(event.movementX, event.movementY);
  });
  document.addEventListener('pointerlockchange', () => {
    drag = undefined;
  });
  function clearPointers() {
    for (const [id, button] of touches) {
      if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
      input.release(controlCode(button));
    }
    touches.clear();
    clearStick();
    if (drag && canvas.hasPointerCapture(drag.pointerId)) canvas.releasePointerCapture(drag.pointerId);
    drag = undefined;
  }
  function resetControls() {
    clearPointers();
    input.reset();
  }
  function reset() {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    resetControls();
  }
  window.addEventListener('resize', clearPointers);
  window.addEventListener('blur', reset);
  return { reset, resetControls };
}
