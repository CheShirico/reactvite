// Поиск по каталогу, который вызывает ИИ-консультант, и проверка присланных им аргументов.
import { categories, products, type Category, type Product } from './catalog.ts'

export const MAX_QUESTION_LENGTH = 500

/** Сколько сайт ждёт ответа модели на один вопрос, вместе со всеми вызовами функции. */
export const CONSULTANT_TIMEOUT_MS = 20_000
export const CONSULTANT_TIMEOUT_MESSAGE = 'Консультант отвечает слишком долго, попробуйте ещё раз'

export const FIND_PRODUCTS = 'find_products'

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
  /** Сколько товаров вернул код. */
  count: number
  error?: string
}

export interface ConsultantReply {
  answer: string
  calls: ToolCallLog[]
}

export interface ToolCallResult {
  log: ToolCallLog
  /** Аргументы, которые уйдут обратно в историю диалога: всегда читаемый JSON. */
  argumentsJson: string
  /** Ответ функции для модели. */
  content: string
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

export function runToolCall(name: string, raw: unknown): ToolCallResult {
  const args = readObject(raw)
  // нечитаемые аргументы модели обратно не отправляем
  const argumentsJson = args === null ? '{}' : JSON.stringify(args)

  const fail = (error: string): ToolCallResult => ({
    log: { name, args: args ?? {}, count: 0, error },
    argumentsJson,
    content: JSON.stringify({ error }),
  })

  if (name !== FIND_PRODUCTS) return fail(`Функции ${name} нет, есть только ${FIND_PRODUCTS}.`)
  if (args === null) return fail('Аргументы не читаются как JSON-объект и заменены на {}. Вызови функцию ещё раз с верными аргументами.')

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
