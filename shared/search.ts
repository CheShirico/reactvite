// Функции, которые вызывает ИИ-консультант (поиск по каталогу, точное время, черновик заказа, статус заказа), и проверка присланных им аргументов.
import { categories, formatPrice, products, type Category, type Product } from './catalog.ts'
import { productGuide } from './guide.ts'
import { BAR_WEEK, SHOP_WEEK } from './contacts.ts'
import { openStatus } from './hours.ts'
import { buildDraft, isDraftQuantity, isOrderStatus, MAX_DRAFT_QUANTITY, ORDER_STATUSES, phoneKey, type OrderDraft, type StoredOrder } from './order.ts'

export const MAX_QUESTION_LENGTH = 500

/** Сколько сайт ждёт ответа модели на один вопрос, вместе со всеми вызовами функции. */
export const CONSULTANT_TIMEOUT_MS = 20_000
export const CONSULTANT_TIMEOUT_MESSAGE = 'Консультант отвечает слишком долго, попробуйте ещё раз'

export const FIND_PRODUCTS = 'find_products'
export const GET_TIME = 'get_time'
export const PREPARE_ORDER = 'prepare_order'
export const GET_ORDER_STATUS = 'get_order_status'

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
  /** Что вернул код, если это не товары (get_time, prepare_order, get_order_status). */
  result?: string
  error?: string
  /** Вызов добавил код, а не модель: в ответе были цены, а поиска не было. */
  forced?: boolean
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

/** Аргументы get_order_status: номер заказа и телефон, который покупатель оставил при заказе. */
function readOrderLookup(args: Record<string, unknown>): { id: number; phone: string } | string {
  const extra = Object.keys(args).filter((key) => key !== 'order_id' && key !== 'phone')
  if (extra.length > 0) return `Неизвестные аргументы: ${extra.join(', ')}. Есть только order_id и phone.`

  // номер иногда приходит строкой, в том числе «№ 12»
  const raw = args.order_id
  const id = typeof raw === 'string' && /^№?\s*\d{1,9}$/.test(raw.trim()) ? Number(raw.replace(/\D/g, '')) : raw
  if (typeof id !== 'number' || !Number.isInteger(id) || id < 1 || id > 999_999_999) {
    return 'order_id должен быть номером заказа, целым числом от 1. Если покупатель его не назвал, спроси.'
  }

  const phone = typeof args.phone === 'string' ? args.phone.trim() : ''
  const digits = phone.replace(/\D/g, '')
  if (!/^[\d\s()+-]{1,30}$/.test(phone) || digits.length < 10 || digits.length > 15) {
    return 'phone должен быть телефоном, который покупатель оставил при заказе, например +7 700 000 00 00. Если он его не назвал, спроси.'
  }
  return { id, phone }
}

/** Время из базы (UTC) в Казахстане: «18 декабря 2026 г. в 14:30». */
function orderTime(createdAt: string): string | undefined {
  const date = new Date(`${createdAt.replace(' ', 'T')}Z`)
  return Number.isNaN(date.getTime()) ? undefined : new Intl.DateTimeFormat('ru-RU', { timeZone: 'Asia/Almaty', dateStyle: 'long', timeStyle: 'short' }).format(date)
}

export interface ToolOptions {
  now?: Date
  /** Черновик заказа доступен, только если спрашивающий умеет показать карточку с кнопками. */
  canOrder?: boolean
  /** Достаёт заказ из базы. Без неё функции get_order_status нет. */
  findOrder?: (id: number) => Promise<StoredOrder | null>
}

export async function runToolCall(name: string, raw: unknown, { now = new Date(), canOrder = false, findOrder }: ToolOptions = {}): Promise<ToolCallResult> {
  // у get_time нет аргументов, и модель может прислать вместо них пустую строку
  const args = name === GET_TIME && (raw === '' || raw === undefined) ? {} : readObject(raw)
  // нечитаемые аргументы модели обратно не отправляем
  const argumentsJson = args === null ? '{}' : JSON.stringify(args)

  const fail = (error: string): ToolCallResult => ({
    log: { name, args: args ?? {}, ...(name === FIND_PRODUCTS ? { count: 0 } : {}), error },
    argumentsJson,
    content: JSON.stringify({ error }),
  })

  const available = [FIND_PRODUCTS, GET_TIME, ...(findOrder ? [GET_ORDER_STATUS] : []), ...(canOrder ? [PREPARE_ORDER] : [])]
  if (!available.includes(name)) return fail(`Функции ${name} нет, есть только ${available.join(', ')}.`)
  if (args === null) return fail('Аргументы не читаются как JSON-объект и заменены на {}. Вызови функцию ещё раз с верными аргументами.')

  if (name === GET_TIME) {
    if (Object.keys(args).length > 0) return fail(`У ${GET_TIME} нет аргументов. Вызови её с {}.`)
    const time = currentTime(now)
    // открыто ли сейчас, считаем сами: модель плохо сравнивает время с графиком
    const shop = openStatus(SHOP_WEEK, now)
    const bar = openStatus(BAR_WEEK, now)
    return {
      log: { name, args, result: `${time}. Магазин: ${shop}` },
      argumentsJson,
      content: JSON.stringify({ time, timezone: 'Казахстан, UTC+5', shop_status: shop, bar_status: bar }),
    }
  }

  if (name === GET_ORDER_STATUS && findOrder) {
    const lookup = readOrderLookup(args)
    if (typeof lookup === 'string') return fail(lookup)

    let order: StoredOrder | null
    try {
      order = await findOrder(lookup.id)
    } catch (cause) {
      console.error('Не удалось прочитать заказ', cause)
      return fail('Не удалось проверить заказ. Попроси покупателя спросить ещё раз чуть позже.')
    }
    // чужой заказ не показываем: номер без своего телефона ничего не открывает, а «нет заказа» и «не тот телефон» звучат одинаково
    if (!order || phoneKey(order.phone) !== phoneKey(lookup.phone)) {
      return fail('Заказа с таким номером и телефоном нет. Попроси покупателя сверить номер заказа и телефон, который он оставил при заказе.')
    }

    const statusText = isOrderStatus(order.status) ? ORDER_STATUSES[order.status] : 'Статус не указан, подробности по телефону'
    return {
      log: { name, args, result: statusText },
      argumentsJson,
      content: JSON.stringify({
        order_id: order.id,
        status_text: statusText,
        created: orderTime(order.createdAt),
        total_kzt: order.total,
        items: order.items.map(({ name, quantity }) => ({ name, quantity })),
      }),
    }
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
      // about есть не у всех: общие сведения о виде товара, чтобы сравнивать и советовать (guide.ts)
      products: found.map(({ id, name, category, price, description }) => ({ name, category, price_kzt: price, description, about: productGuide[id] })),
    }),
  }
}
