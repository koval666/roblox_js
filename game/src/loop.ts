const hz = 60;

export function createLoop(step: (seconds: number) => void) {
  let previous: number | undefined;
  let pending = 0;

  function frame(nowMs: number) {
    if (previous !== undefined) {
      // Ограничиваем догоняющие шаги при зависании активной вкладки.
      pending += Math.min(nowMs - previous, 250) * hz / 1000;
    }
    previous = nowMs;
    // Допуск компенсирует погрешность дробных временных меток кадров.
    while (pending >= 1 - 1e-9) {
      step(1 / hz);
      pending--;
    }
  }

  function reset() {
    previous = undefined;
    pending = 0;
  }

  return { frame, reset };
}
