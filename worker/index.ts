import { products } from '../shared/catalog.ts'
import { parseOrder } from '../shared/order.ts'

const MAX_BODY_LENGTH = 10_000

function error(status: number, message: string, headers?: HeadersInit): Response {
  return Response.json({ error: message }, { status, headers })
}

// Тип ответа указан явно: без него типы Env из cloudflare.config.ts зацикливаются.
async function createOrder(request: Request, env: Env): Promise<Response> {
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return error(415, 'Ожидается JSON')
  }

  const text = await request.text()
  if (text.length > MAX_BODY_LENGTH) return error(413, 'Слишком большой запрос')

  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return error(400, 'Некорректный запрос')
  }

  const result = parseOrder(body)
  if (!result.ok) return error(400, result.error)
  const { name, phone, comment, items, total } = result.order

  try {
    const { meta } = await env.DB.prepare(
      'INSERT INTO orders (customer_name, phone, comment, items, total) VALUES (?, ?, ?, ?, ?)',
    )
      .bind(name, phone, comment, JSON.stringify(items), total)
      .run()

    return Response.json({ id: meta.last_row_id, total }, { status: 201 })
  } catch (cause) {
    console.error('Не удалось сохранить заказ', cause)
    return error(500, 'Не удалось сохранить заказ, попробуйте ещё раз')
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url)

    // Каталог для Telegram-бота: те же товары и цены, что на сайте.
    if (pathname === '/api/products') {
      if (request.method !== 'GET') return error(405, 'Метод не поддерживается', { allow: 'GET' })
      return Response.json(
        { products: products.map(({ art: _art, ...product }) => product) },
        { headers: { 'cache-control': 'public, max-age=60' } },
      )
    }

    if (pathname === '/api/orders') {
      if (request.method !== 'POST') return error(405, 'Метод не поддерживается', { allow: 'POST' })
      return createOrder(request, env)
    }

    return error(404, 'Не найдено')
  },
} satisfies ExportedHandler<Env>
