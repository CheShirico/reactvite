import { products } from '../shared/catalog.ts'
import { buildDraft, parseOrder } from '../shared/order.ts'
import { CONSULTANT_TIMEOUT_MESSAGE, MAX_QUESTION_LENGTH, readHistory } from '../shared/search.ts'
import { consult } from './consultant.ts'

const MAX_BODY_LENGTH = 10_000

function error(status: number, message: string, headers?: HeadersInit): Response {
  return Response.json({ error: message }, { status, headers })
}

/** Читает тело запроса как JSON; при ошибке возвращает готовый ответ. */
async function readJson(request: Request): Promise<{ body: unknown } | { failure: Response }> {
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return { failure: error(415, 'Ожидается JSON') }
  }

  const text = await request.text()
  if (text.length > MAX_BODY_LENGTH) return { failure: error(413, 'Слишком большой запрос') }

  try {
    return { body: JSON.parse(text) }
  } catch {
    return { failure: error(400, 'Некорректный запрос') }
  }
}

/** Сначала личный счётчик: отклонённые запросы одного посетителя не расходуют общий. */
async function overLimit(visitor: string, env: Env): Promise<boolean> {
  if (!(await env.VISITOR_LIMIT.limit({ key: visitor })).success) return true
  return !(await env.TOTAL_LIMIT.limit({ key: 'consultant' })).success
}

async function askConsultant(request: Request, env: Env): Promise<Response> {
  const read = await readJson(request)
  if ('failure' in read) return read.failure

  const body = read.body as { question?: unknown; history?: unknown; user?: unknown; drafts?: unknown } | null
  const question = typeof body?.question === 'string' ? body.question.trim() : ''
  if (!question) return error(400, 'Напишите вопрос')
  if (question.length > MAX_QUESTION_LENGTH) return error(400, `Вопрос не длиннее ${MAX_QUESTION_LENGTH} символов`)

  // Посетителя из интернета Cloudflare всегда помечает заголовком cf-connecting-ip. Запрос от Telegram-бота идёт
  // по привязке Worker'ов без него: только такой запрос может прислать историю разговора и свой идентификатор.
  const address = request.headers.get('cf-connecting-ip')
  let history: ReturnType<typeof readHistory> = []
  let visitor = address ?? 'local'
  if (address === null) {
    history = readHistory(body?.history)
    if (history === null) return error(400, 'Некорректная история разговора')
    if (typeof body?.user === 'string' && body.user.length > 0 && body.user.length <= 64) visitor = `bot:${body.user}`
  }

  if (await overLimit(visitor, env)) {
    return error(429, 'Слишком много вопросов подряд. Подождите минуту и спросите снова.', { 'retry-after': '60' })
  }

  try {
    // черновик заказа нужен только тому, кто покажет карточку с кнопками: сайт присылает drafts, Telegram-бот — нет
    return Response.json(await consult(env.AI, question, history, body?.drafts === true))
  } catch (cause) {
    console.error('Консультант не ответил', cause)
    if (cause instanceof Error && cause.name === 'TimeoutError') return error(504, CONSULTANT_TIMEOUT_MESSAGE)
    return error(502, 'Консультант сейчас не отвечает, попробуйте ещё раз')
  }
}

/**
 * Покупатель нажал «Подтвердить» на черновике консультанта. Состав проверяется и сумма считается заново.
 * Имя и телефон не спрашиваем и в базу ничего не пишем: номер видит только покупатель.
 */
async function confirmDraft(request: Request): Promise<Response> {
  const read = await readJson(request)
  if ('failure' in read) return read.failure

  const result = buildDraft((read.body as { items?: unknown } | null)?.items)
  if (!result.ok) return error(400, result.error)

  // буква отличает такие номера от номеров заказов из корзины
  const number = `К-${100_000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900_000)}`
  return Response.json({ number, total: result.draft.total }, { status: 201 })
}

// Тип ответа указан явно: без него типы Env из cloudflare.config.ts зацикливаются.
async function createOrder(request: Request, env: Env): Promise<Response> {
  const read = await readJson(request)
  if ('failure' in read) return read.failure
  const { body } = read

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

    if (pathname === '/api/consultant') {
      if (request.method !== 'POST') return error(405, 'Метод не поддерживается', { allow: 'POST' })
      return askConsultant(request, env)
    }

    if (pathname === '/api/orders/confirm') {
      if (request.method !== 'POST') return error(405, 'Метод не поддерживается', { allow: 'POST' })
      return confirmDraft(request)
    }

    if (pathname === '/api/orders') {
      if (request.method !== 'POST') return error(405, 'Метод не поддерживается', { allow: 'POST' })
      return createOrder(request, env)
    }

    return error(404, 'Не найдено')
  },
} satisfies ExportedHandler<Env>
