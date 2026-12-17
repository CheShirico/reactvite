// Функции, которые вызывает ИИ-консультант (поиск по каталогу, точное время, черновик заказа), и проверка присланных им аргументов.
import { categories, formatPrice, products, type Category, type Product } from './catalog.ts'
import { buildDraft, isDraftQuantity, MAX_DRAFT_QUANTITY, type OrderDraft } from './order.ts'

export const MAX_QUESTION_LENGTH = 500

/** Сколько сайт ждёт ответа модели на один вопрос, вместе со всеми вызовами функции. */
export const CONSULTANT_TIMEOUT_MS = 20_000
export const CONSULTANT_TIMEOUT_MESSAGE = 'Консультант отвечает слишком долго, попробуйте ещё раз'

export const FIND_PRODUCTS = 'find_products'
export const GET_TIME = 'get_time'
export const PREPARE_ORDER = 'prepare_order'

/** Реплика прошлого разговора: её присылает Telegram-бот, чтобы консультант помнил, о чём речь. */
export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export const MAX_HISTORY_TURNS = 12
export const MAX_TURN_LENGTH = 2000

export function readHistory(value: unknown): ChatTurn[] | null {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > MAX_HISTORY_TURNS) return null
  const turns: ChatTurn[] = []
  for (const turn of value as Partial<ChatTurn>[]) {
    const valid = (turn?.role === 'user' || turn?.role === 'assistant') && typeof turn.content === 'string' && turn.content.length <= MAX_TURN_LENGTH
    if (!valid) return null
    turns.push({ role: turn.role!, content: turn.content! })
  }
  return turns
}

/** Строка журнала: что попросила модель и что сделал код. */
export interface ToolCallLog {
  name: string
  args: Record<string, unknown>
  /** Сколько товаров вернул код (find_products). */
  count?: number
  /** Что вернул код, если это не товары (get_time, prepare_order). */
  result?: string
  error?: string
}

export interface ConsultantReply {
  answer: string
  calls: ToolCallLog[]
  /** Черновик заказа от prepare_order. Заказом он станет, только если покупатель соберёт его, подтвердит и оформит в корзине. */
  draft?: OrderDraft
}

export interface ToolCallResult {
  log: ToolCallLog
  /** Аргументы, которые уйдут обратно в историю диалога: всегда читаемый JSON. */
  argumentsJson: string
  /** Ответ функции для модели. */
  content: string
  draft?: OrderDraft
}

interface Filters {
  category?: Category
  maxPrice?: number
}

export function findProducts({ category, maxPrice }: Filters): Product[] {
  return products.filter(
    (product) => (category === undefined || product.category === category) && (maxPrice === undefined || product.price <= maxPrice),
  )
}

/** Дата и время в Казахстане (вся страна живёт по UTC+5), например «четверг, 17 декабря 2026 г. в 16:46». */
export function currentTime(now = new Date()): string {
  return new Intl.DateTimeFormat('ru-RU', { timeZone: 'Asia/Almaty', dateStyle: 'full', timeStyle: 'short' }).format(now)
}

function readObject(raw: unknown): Record<string, unknown> | null {
  let value = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      return null
    }
  }
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function readFilters(args: Record<string, unknown>): Filters | string {
  const unknown = Object.keys(args).filter((key) => key !== 'category' && key !== 'max_price')
  if (unknown.length > 0) return `Неизвестные аргументы: ${unknown.join(', ')}. Есть только category и max_price.`

  const filters: Filters = {}
  const { category, max_price: maxPrice } = args

  if (category !== undefined && category !== null) {
    const known = categories.find((item) => item === category)
    if (!known) return `Такой категории нет. Допустимые значения category: ${categories.join(', ')}.`
    filters.category = known
  }

  if (maxPrice !== undefined && maxPrice !== null) {
    // модели иногда присылают число строкой
    const price = typeof maxPrice === 'string' && /^\d+(\.\d+)?$/.test(maxPrice) ? Number(maxPrice) : maxPrice
    if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) return 'max_price должен быть неотрицательным числом в тенге.'
    filters.maxPrice = price
  }

  return filters
}

// модель может изменить регистр, кавычки или «ё», но не само название
const normalizeName = (name: string) => name.toLowerCase().replaceAll('ё', 'е').replace(/[«»„“”"']/g, '').replace(/\s+/g, ' ').trim()
const productsByName = new Map(products.map((product) => [normalizeName(product.name), product]))

/** Аргументы prepare_order: только названия и количество. Цену и сумму от модели не принимаем. */
function readDraft(args: Record<string, unknown>): OrderDraft | string {
  const extra = Object.keys(args).filter((key) => key !== 'items')
  if (extra.length > 0) return `Неизвестные аргументы: ${extra.join(', ')}. Есть только items.`
  if (!Array.isArray(args.items) || args.items.length === 0) return 'items должен быть непустым списком вида [{"name": "…", "quantity": 1}].'

  const lines: { id: string; quantity: number }[] = []
  for (const item of args.items as unknown[]) {
    const line = typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : {}
    if (typeof line.name !== 'string') return 'У каждого товара должны быть name и quantity.'
    const unknown = Object.keys(line).filter((key) => key !== 'name' && key !== 'quantity')
    if (unknown.length > 0) return `Неизвестные поля товара: ${unknown.join(', ')}. Есть только name и quantity, цены и сумму считает магазин.`
    const product = productsByName.get(normalizeName(line.name))
    if (!product) return `Товара «${line.name}» в каталоге нет. Новый черновик не создан. Возьми точное название из ${FIND_PRODUCTS}.`
    if (!isDraftQuantity(line.quantity)) {
      return `Количество товара «${product.name}» должно быть целым числом от 1 до ${MAX_DRAFT_QUANTITY}. Новый черновик не создан.`
    }
    if (lines.some(({ id }) => id === product.id)) return `Товар «${product.name}» указан дважды. Объедини в одну строку. Новый черновик не создан.`
    lines.push({ id: product.id, quantity: line.quantity })
  }

  const result = buildDraft(lines)
  return result.ok ? result.draft : result.error
}

/** canOrder: черновик заказа доступен, только если спрашивающий умеет показать карточку с кнопками. */
export function runToolCall(name: string, raw: unknown, now = new Date(), canOrder = false): ToolCallResult {
  // у get_time нет аргументов, и модель может прислать вместо них пустую строку
  const args = name === GET_TIME && (raw === '' || raw === undefined) ? {} : readObject(raw)
  // нечитаемые аргументы модели обратно не отправляем
  const argumentsJson = args === null ? '{}' : JSON.stringify(args)

  const fail = (error: string): ToolCallResult => ({
    log: { name, args: args ?? {}, ...(name === FIND_PRODUCTS ? { count: 0 } : {}), error },
    argumentsJson,
    content: JSON.stringify({ error }),
  })

  const available = canOrder ? [FIND_PRODUCTS, GET_TIME, PREPARE_ORDER] : [FIND_PRODUCTS, GET_TIME]
  if (!available.includes(name)) return fail(`Функции ${name} нет, есть только ${available.join(', ')}.`)
  if (args === null) return fail('Аргументы не читаются как JSON-объект и заменены на {}. Вызови функцию ещё раз с верными аргументами.')

  if (name === GET_TIME) {
    if (Object.keys(args).length > 0) return fail(`У ${GET_TIME} нет аргументов. Вызови её с {}.`)
    const time = currentTime(now)
    return { log: { name, args, result: time }, argumentsJson, content: JSON.stringify({ time, timezone: 'Казахстан, UTC+5' }) }
  }

  if (name === PREPARE_ORDER) {
    const draft = readDraft(args)
    if (typeof draft === 'string') return fail(draft)
    return {
      log: { name, args, result: `черновик на ${formatPrice(draft.total)}` },
      argumentsJson,
      draft,
      content: JSON.stringify({
        status: 'Это только черновик, заказ НЕ оформлен. Покупатель увидит карточку с кнопками «Собрать заказ» и «Отменить».',
        items: draft.items.map(({ name, price, quantity }) => ({ name, quantity, price_kzt: price })),
        total_kzt: draft.total,
      }),
    }
  }

  const filters = readFilters(args)
  if (typeof filters === 'string') return fail(filters)

  const found = findProducts(filters)
  return {
    log: { name, args, count: found.length },
    argumentsJson,
    content: JSON.stringify({
      found: found.length,
      products: found.map(({ name, category, price, description }) => ({ name, category, price_kzt: price, description })),
    }),
  }
}
