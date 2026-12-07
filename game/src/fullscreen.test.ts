import { afterEach, expect, test, vi } from 'vitest';
import { bindFullscreen } from './fullscreen';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup() {
  const doc = Object.assign(new EventTarget(), {
    documentElement: {}, fullscreenElement: null as object | null,
    exitFullscreen: vi.fn(async () => { doc.fullscreenElement = null; }),
  });
  const button = Object.assign(new EventTarget(), {
    ownerDocument: doc, classList: { toggle: vi.fn() }, setAttribute: vi.fn(), disabled: false, title: '',
  });
  const hint = { hidden: true };
  bindFullscreen(button as unknown as HTMLButtonElement, hint as HTMLElement);
  return { doc, button, hint, tap: async () => { button.dispatchEvent(new Event('click')); await Promise.resolve(); } };
}

test('разворачивает документ вместе с интерфейсом и учитывает системный выход', async () => {
  const { doc, button, tap } = setup();
  Object.assign(doc.documentElement, { requestFullscreen: async () => { doc.fullscreenElement = doc.documentElement; } });
  await tap();
  expect(button.title).toContain('Выйти');
  await tap();
  expect(doc.exitFullscreen).toHaveBeenCalledOnce();
  await tap();
  doc.fullscreenElement = null;
  doc.dispatchEvent(new Event('fullscreenchange'));
  expect(button.title).toBe('На весь экран');
});

test.each([true, false])('отказ или отсутствие API не блокируют игру (есть API %s)', async supported => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  const { doc, button, hint, tap } = setup();
  if (supported) Object.assign(doc.documentElement, { requestFullscreen: () => Promise.reject(new Error()) });
  await tap();
  expect(hint.hidden).toBe(false);
  expect(button.disabled).toBe(false);
  vi.advanceTimersByTime(6500);
  expect(hint.hidden).toBe(true);
});
