# Фронтенд 0n26 v2

React + Vite + TypeScript. На этом этапе — статический каркас без сервера и вызовов API.

## Требования

- Node.js LTS **26.x** (зафиксировано в `engines` и `.nvmrc`), npm.

## Как запустить

```bash
cd web
npm ci
npm run dev
```

Vite подскажет локальный адрес (обычно <http://localhost:5173>). Страницы: `/` и `/roadmap`.

## Скрипты

| Команда | Что делает |
| --- | --- |
| `npm run dev` | Локальная разработка с горячей перезагрузкой |
| `npm run build` | Собирает статику в `web/dist` (`index.html`, `assets/*`, содержимое `public/*`) |
| `npm run preview` | Локально смотрит собранный `dist` |
| `npm run typecheck` | Проверка типов TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Тесты (Vitest + Testing Library, окружение jsdom) |
| `npm run check` | Всё подряд: `typecheck` → `lint` → `test` → `build`; падает с ненулевым кодом на первой же ошибке |

## Страницы

- `/` — заглушка «0n26 v2 · скоро» и ссылка на `/roadmap`.
- `/roadmap` — витрина этапов из `public/roadmap.json` (его генерирует синк из трекера). Если файла нет или он битый, показывается заглушка «Витрина скоро появится».

`web/public/*` при сборке копируется в корень `dist`, поэтому `roadmap.json` оказывается по адресу `/roadmap.json`.

## Почему такие зависимости

- **Роутер — `react-router-dom`**: стандартный History API-роутер для React, понимает прямые переходы на `/roadmap` (на приставке для этого настроен SPA-fallback на `index.html`).
- **Тесты — Vitest + Testing Library**: Vitest использует ту же конфигурацию Vite, что и сборка, а Testing Library проверяет страницы так, как их видит пользователь.
- **Линт — ESLint + typescript-eslint + react-hooks**: минимальный набор без форматтера и лишних плагинов.
