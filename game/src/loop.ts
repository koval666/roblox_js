const hz = 60;

export function createLoop(step: (seconds: number) => void) {
  let previous: number | undefined;
  let pending = 0;

  function frame(nowMs: number) {
    // Одинаково ограничиваем шаги физики и время анимации при зависании вкладки.
    const seconds = previous === undefined ? 0 : Math.max(0, Math.min(nowMs - previous, 250)) / 1000;
    pending += seconds * hz;
    previous = nowMs;
    // Допуск компенсирует погрешность дробных временных меток кадров.
    while (pending >= 1 - 1e-9) {
      step(1 / hz);
      pending--;
    }
    return seconds;
  }

  function reset() {
    previous = undefined;
    pending = 0;
  }

  return { frame, reset };
}
