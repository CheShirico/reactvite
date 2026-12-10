# reactvite

React + TypeScript + Vite с [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/): фронтенд и Worker-API в одном проекте.

## Структура

- `src/` — React-приложение
- `worker/index.ts` — Worker, обрабатывает запросы `/api/*`
- `cloudflare.config.ts` — настройки Cloudflare Workers

## Команды

| Команда | Что делает |
| --- | --- |
| `npm run dev` | дев-сервер, Worker работает в `workerd` |
| `npm run build` | проверка типов и сборка |
| `npm run preview` | сборка и локальный запуск результата |
| `npm run deploy` | сборка и деплой в Cloudflare (нужен `npx cf auth login`) |
| `npm run lint` | Oxlint |
| `npm run cf-typegen` | обновить типы Worker после изменения `cloudflare.config.ts` |
