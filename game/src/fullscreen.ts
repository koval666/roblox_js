type ScreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};

export function bindFullscreen(button: HTMLButtonElement, hint: HTMLElement) {
  const doc: ScreenDocument = button.ownerDocument;
  const root: HTMLElement & { webkitRequestFullscreen?: () => void } = doc.documentElement;
  const active = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
  let timer: number | undefined;

  function update() {
    const full = active();
    button.classList.toggle('active', full);
    button.title = full ? 'Выйти из полноэкранного режима' : 'На весь экран';
    button.setAttribute('aria-label', button.title);
    hint.hidden = true;
    button.disabled = false;
  }

  function explain() {
    update();
    hint.textContent = 'Браузер не разрешил полный экран. Попробуйте добавить игру на экран «Домой» через меню браузера и открыть её со значка.';
    hint.hidden = false;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { hint.hidden = true; }, 6500);
  }

  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      if (active()) {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
        else return explain();
      } else if (root.requestFullscreen) {
        await root.requestFullscreen({ navigationUI: 'hide' });
      } else if (root.webkitRequestFullscreen) {
        root.webkitRequestFullscreen();
      } else return explain();
      update();
    } catch {
      explain();
    }
  });
  for (const event of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(event, update);
  for (const event of ['fullscreenerror', 'webkitfullscreenerror']) doc.addEventListener(event, explain);
  update();
}
