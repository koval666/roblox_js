# Roblox JS

Одиночная браузерная ролевая игра. [План первой версии](ROADMAP.md) и [архитектура](ARCHITECTURE.md) описывают устройство проекта.

## Локальная разработка

Нужна Node.js 22.12+, 24.x или 26+ с npm. Выполняйте команды из корня репозитория.

| Команда | Назначение |
| --- | --- |
| `npm ci` | Установить зависимости по `package-lock.json`. |
| `npm run dev` | Запустить сервер разработки. Откройте адрес, напечатанный Vite. |
| `npm run typecheck` | Проверить типы TypeScript. |
| `npm test` | Один раз выполнить тесты Vitest. |
| `npm run build` | Собрать статические файлы игры в `dist/`. |

Точка входа сборки игры находится в `game/index.html`. Корневой `index.html` обслуживает действующую стартовую страницу GitHub Pages.

## Управление

- **WASD** или **стрелки** для перемещения.
- **E** для смены цвета тестового блока.
- Зажмите левую кнопку мыши на сцене и перетащите указатель влево или вправо, чтобы повернуть камеру.

## Ручная публикация на GitHub Pages

После `npm run build` каталог `dist/` можно разместить на статическом хостинге. Vite использует относительные пути к ресурсам, поэтому одна сборка работает в корне сайта и в подкаталоге `/roblox_js/`.

1. Когда сборка будет готова заменить текущую страницу, сохраните пример ниже как `.github/workflows/pages.yml` в ветке по умолчанию. [Пользовательские процессы GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
2. В настройках репозитория откройте **Settings → Pages → Build and deployment → Source** и выберите **GitHub Actions**. Если настроен собственный домен, проверьте поле **Custom domain**. [Настройка источника публикации](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
3. На вкладке **Actions** откройте **Publish game to Pages**, нажмите **Run workflow** и запустите процесс из ветки по умолчанию. После успешной публикации откройте адрес из задания `deploy`. [Ручной запуск GitHub Actions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).

```yaml
name: Publish game to Pages

on:
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      pages: read
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v7
        with:
          node-version: '24'
      - uses: actions/configure-pages@v5
      - run: npm ci
      - run: npm run build
      - uses: actions/upload-pages-artifact@v4
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```
