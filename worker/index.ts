import { products } from '../shared/catalog.ts'
import { isClientEvent, readSession } from '../shared/funnel.ts'
import { buildDraft, parseOrder, type OrderDraft } from '../shared/order.ts'
import { CONSULTANT_TIMEOUT_MESSAGE, CONSULTANT_TIMEOUT_MS, MAX_QUESTION_LENGTH, readHistory } from '../shared/search.ts'
import { NO_WISHES, readWishes, updateWishes } from '../shared/wishes.ts'
import { consult } from './consultant.ts'
import { recordFunnel } from './funnel.ts'
import { findOrder } from './orders.ts'
import { handlePhotos, handleStudio } from './studio.ts'

const MAX_BODY_LENGTH = 16_000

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

async function askConsultant(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const read = await readJson(request)
  if ('failure' in read) return read.failure

  const body = read.body as { question?: unknown; history?: unknown; user?: unknown; drafts?: unknown; draft?: unknown; wishes?: unknown; session?: unknown } | null
  const question = typeof body?.question === 'string' ? body.question.trim() : ''
  if (!question) return error(400, 'Напишите вопрос')
  if (question.length > MAX_QUESTION_LENGTH) return error(400, `Вопрос не длиннее ${MAX_QUESTION_LENGTH} символов`)

  // черновик заказа нужен только тому, кто покажет карточку с кнопками: сайт присылает drafts, Telegram-бот — нет
  const canOrder = body?.drafts === true

  // Посетителя из интернета Cloudflare всегда помечает заголовком cf-connecting-ip. Запрос от Telegram-бота идёт
  // по привязке Worker'ов без него: только такой запрос может прислать свой идентификатор. Историю разговора
  // присылают бот и сайт, когда собирает заказ: без неё не ответить на «добавь ещё один».
  const address = request.headers.get('cf-connecting-ip')
  let history: ReturnType<typeof readHistory> = []
  let visitor = address ?? 'local'
  let wishes = NO_WISHES
  if (address === null || canOrder) {
    history = readHistory(body?.history)
    if (history === null) return error(400, 'Некорректная история разговора')
    // бюджет и повод сайт помнит за весь разговор; бот их не присылает — собираем по истории, что он прислал
    const known =
      body?.wishes === undefined
        ? history.filter(({ role }) => role === 'user').reduce((all, { content }) => updateWishes(all, content), NO_WISHES)
        : readWishes(body.wishes)
    if (!known) return error(400, 'Некорректный запрос')
    wishes = updateWishes(known, question)
  }
  if (address === null && typeof body?.user === 'string' && body.user.length > 0 && body.user.length <= 64) visitor = `bot:${body.user}`

  // что сейчас в черновике на сайте; цены и сумму всё равно берём из каталога
  let draft: OrderDraft | undefined
  if (canOrder && body?.draft !== undefined) {
    const result = buildDraft(body.draft)
    if (!result.ok) return error(400, result.error)
    draft = result.draft
  }

  if (await overLimit(visitor, env)) {
    return error(429, 'Слишком много вопросов подряд. Подождите минуту и спросите снова.', { 'retry-after': '60' })
  }

  // воронку ведём только для сайта, где есть карточка заказа; сессия нужна, чтобы связать шаги одного покупателя
  const session = canOrder ? readSession(body?.session) : null
  const asked = session ? recordFunnel(env.DB, session, 'question') : undefined
  if (asked) ctx.waitUntil(asked)

  try {
    const reply = await consult(env.AI, question, history, canOrder ? { draft } : undefined, (id) => findOrder(env.DB, id), CONSULTANT_TIMEOUT_MS, wishes)
    if (session && asked && reply.draft) ctx.waitUntil(asked.then(() => recordFunnel(env.DB, session, 'draft')))
    return Response.json(reply)
  } catch (cause) {
    console.error('Консультант не ответил', cause)
    if (cause instanceof Error && cause.name === 'TimeoutError') return error(504, CONSULTANT_TIMEOUT_MESSAGE)
    return error(502, 'Консультант сейчас не отвечает, попробуйте ещё раз')
  }
}

// Тип ответа указан явно: без него типы Env из cloudflare.config.ts зацикливаются.
/** Шаги воронки, которые видит только сайт: «Собрать заказ» и «Подтвердить». */
async function trackFunnel(request: Request, env: Env): Promise<Response> {
  const read = await readJson(request)
  if ('failure' in read) return read.failure

  const body = read.body as { session?: unknown; event?: unknown } | null
  const session = readSession(body?.session)
  if (!session || !isClientEvent(body?.event)) return error(400, 'Некорректный запрос')

  await recordFunnel(env.DB, session, body.event)
  return new Response(null, { status: 204 })
}

async function createOrder(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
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

    // заказ из той же вкладки, где консультант собрал и подтвердил товары: последний шаг воронки
    const session = readSession((body as { session?: unknown } | null)?.session)
    if (session) ctx.waitUntil(recordFunnel(env.DB, session, 'order'))

    return Response.json({ id: meta.last_row_id, total }, { status: 201 })
  } catch (cause) {
    console.error('Не удалось сохранить заказ', cause)
    return error(500, 'Не удалось сохранить заказ, попробуйте ещё раз')
  }
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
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
      return askConsultant(request, env, ctx)
    }

    if (pathname === '/api/orders') {
      if (request.method !== 'POST') return error(405, 'Метод не поддерживается', { allow: 'POST' })
      return createOrder(request, env, ctx)
    }

    if (pathname === '/api/funnel') {
      if (request.method !== 'POST') return error(405, 'Метод не поддерживается', { allow: 'POST' })
      return trackFunnel(request, env)
    }

    if (pathname.startsWith('/api/studio/')) return handleStudio(request, env, pathname.slice('/api/studio'.length))

    if (pathname === '/api/photos' || pathname.startsWith('/api/photos/')) {
      if (request.method !== 'GET') return error(405, 'Метод не поддерживается', { allow: 'GET' })
      return handlePhotos(env, pathname.slice('/api/photos'.length))
    }

    return error(404, 'Не найдено')
  },
} satisfies ExportedHandler<Env>
