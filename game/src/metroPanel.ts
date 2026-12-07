import './metroPanel.css';

interface Destination {
  id: string;
  name: string;
  color: string;
}

export function bindMetroPanel(onChoose: (id: string) => void) {
  const tunnel = document.createElement('div');
  tunnel.className = 'metro-tunnel';
  tunnel.hidden = true;
  tunnel.setAttribute('aria-hidden', 'true');
  document.body.prepend(tunnel);

  const panel = document.createElement('section');
  panel.className = 'metro-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Метро');
  panel.innerHTML = `
    <p class="metro-panel__status" role="status"></p>
    <div class="metro-panel__destinations" role="group" aria-label="Выберите станцию"></div>
    <progress class="metro-panel__progress" aria-label="Ход поездки" max="1" value="0" hidden></progress>
  `;
  document.body.append(panel);

  const status = panel.querySelector<HTMLParagraphElement>('p')!;
  const choices = panel.querySelector<HTMLDivElement>('.metro-panel__destinations')!;
  const meter = panel.querySelector<HTMLProgressElement>('progress')!;
  const menu = document.querySelector<HTMLDialogElement>('dialog');
  const canvas = document.getElementById('game');
  const keys = ['1', '2', '3'];
  let available: readonly Destination[] = [];
  let mode: 'hidden' | 'select' | 'travel' | 'arrived' = 'hidden';
  let previousStation: string | undefined;
  let previousDestination: string | undefined;
  let previousProgress = -1;

  function choose(id: string) {
    if (mode === 'select' && !menu?.open) onChoose(id);
  }

  function showDestinations(station: string, destinations: readonly Destination[]) {
    available = destinations.filter(item => item.name !== station);
    choices.replaceChildren(...available.map((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.style.setProperty('--station-color', item.color);
      const shortcut = document.createElement('kbd');
      shortcut.textContent = keys[index];
      shortcut.setAttribute('aria-hidden', 'true');
      button.setAttribute('aria-keyshortcuts', keys[index]);
      button.append(shortcut, item.name);
      button.addEventListener('click', () => choose(item.id));
      return button;
    }));
  }

  panel.addEventListener('keydown', event => {
    // Сохраняем штатное нажатие кнопки пробелом вместо прыжка.
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) event.stopPropagation();
  });
  window.addEventListener('keydown', event => {
    if (mode !== 'select' || menu?.open || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const item = available[keys.indexOf(event.key)];
    if (!item) return;
    event.preventDefault();
    choose(item.id);
  });

  return (station: string | undefined, destinations: readonly Destination[], destination: string | undefined,
    progress: number, arrived: boolean) => {
    const nextMode = !station ? 'hidden' : destination ? 'travel' : arrived ? 'arrived' : 'select';
    if (nextMode !== mode || station !== previousStation || destination !== previousDestination) {
      if (mode === 'hidden' && nextMode !== 'hidden' && canvas && document.pointerLockElement === canvas) {
        document.exitPointerLock();
      }
      mode = nextMode;
      previousStation = station;
      previousDestination = destination;
      previousProgress = -1;
      panel.hidden = mode === 'hidden';
      meter.hidden = tunnel.hidden = mode !== 'travel';
      choices.hidden = mode !== 'select';

      if (station) {
        if (mode === 'select') {
          status.textContent = `Куда едем? · ${station}`;
          showDestinations(station, destinations);
        } else {
          status.textContent = destination ? `В пути · ${destination}` : `Прибыли · ${station}`;
        }
      }
    }

    if (mode === 'travel' && progress !== previousProgress) {
      previousProgress = progress;
      meter.value = progress;
      // В середине поездки полностью скрываем смену платформы.
      const distance = Math.abs(progress - 0.5);
      const blackout = Math.max(0, Math.min(1, (0.4 - distance) / 0.3));
      tunnel.style.setProperty('--metro-sweep', `${-progress * 1600}px`);
      tunnel.style.setProperty('--metro-blackout', String(blackout));
      tunnel.style.opacity = String(Math.min(1, progress * 12, (1 - progress) * 12));
    }
  };
}
