# The Old Bricks Bar — магазин барных аксессуаров

React + TypeScript + Vite с [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/), интерфейс на [shadcn/ui](https://ui.shadcn.com/) и Tailwind CSS (цвета темы — в `src/index.css`, компоненты — в `src/components/ui/`, классический стиль Vega с кирпичным акцентом). Каталог и корзина работают в браузере, заказы принимает Worker и сохраняет в базу Cloudflare D1. Оплата — при получении.

## Структура

- `shared/catalog.ts` — товары и цены (поменяйте на свои)
- `public/products/` и `src/photos.ts` — фото товаров и их авторы (сейчас это иллюстративные фото под свободными лицензиями). Для каждого фото нужны квадратные `<id>-360.webp`, `-540.webp`, `-640.webp`; оригиналы лежат в `photos-original/`
- `public/robots.txt`, `sitemap.xml`, `llms.txt`, `canonical` в `index.html` — содержат адрес сайта, поменяйте при смене домена
- `build/production-html.ts` — при сборке встраивает стили и создаёт заголовки безопасности (`_headers`)
- `src/useWebMcp.ts` — инструменты для ИИ-агентов (WebMCP)
- `shared/order.ts` — проверка заказа и расчёт суммы
- `src/` — React-приложение
- `worker/index.ts` — `POST /api/orders` и `GET /api/products` (каталог для Telegram-бота)
- `src/telegram.ts` — ссылки на Telegram-бота (проект `translaterbot`, отвечает о товарах и ценах)
- `migrations/` — схема базы
- `cloudflare.config.ts` — настройки Cloudflare Workers

## Запуск на своём компьютере

```sh
npm install
npx cf d1 migrations apply 33b8700f-e792-4d6f-8a10-4b2e676bfaf2 --local
npm run dev
```

## Команды

| Команда | Что делает |
| --- | --- |
| `npm run dev` | дев-сервер, Worker работает в `workerd` |
| `npm run build` | проверка типов и сборка |
| `npm run preview` | сборка и локальный запуск результата |
| `npm run deploy` | сборка и деплой в Cloudflare (нужен `npx cf auth login`) |
| `npm run lint` | Oxlint |
| `npm run cf-typegen` | обновить типы Worker после изменения `cloudflare.config.ts` |

## Заказы

Последние заказы на опубликованном сайте (нужен `npx cf auth login`):

```sh
npx cf d1 query 33b8700f-e792-4d6f-8a10-4b2e676bfaf2 --sql "SELECT * FROM orders ORDER BY id DESC LIMIT 20"
```

Их же можно посмотреть в панели Cloudflare: D1 → `old-bricks-shop`.

## Автодеплой

Cloudflare Workers Builds подключён к этому репозиторию: каждый push в `main` собирает и публикует сайт.

- команда сборки: `npm run build`
- команда деплоя: `npx cf deploy --prebuilt`
- версия Node: файл `.node-version`

Настройки и журналы сборок — в панели Cloudflare: Workers & Pages → `reactvite`. Изменения схемы базы из `migrations/` автоматически не применяются.
