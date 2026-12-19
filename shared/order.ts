import { formatPrice, productsById } from './catalog.ts'
import { PHONE } from './contacts.ts'

export const MAX_QUANTITY = 99

/**
 * Правило магазина: через сайт можно заказать не больше чем на эту сумму, в тенге.
 * Остатков мы не знаем, а крупный заказ нужно согласовать, поэтому его оформляют по телефону.
 * Сумму проверяют сервер (корзина и консультант) и интерфейс; менять число нужно только здесь.
 */
export const MAX_ORDER_TOTAL = 150_000

/** Текст ошибки, если сумма больше разрешённой, иначе null. */
export function totalError(total: number): string | null {
  if (total <= MAX_ORDER_TOTAL) return null
  return `Заказ на сайте не больше ${formatPrice(MAX_ORDER_TOTAL)}, а здесь ${formatPrice(total)}. Крупный заказ оформляют по телефону ${PHONE}.`
}
/** Сколько штук одного товара можно заказать через ИИ-консультанта. */
export const MAX_DRAFT_QUANTITY = 20

export interface OrderLine {
  id: string
  quantity: number
}

export interface OrderRequest {
  name: string
  phone: string
  comment: string
  items: OrderLine[]
}

export interface ValidOrder {
  name: string
  phone: string
  comment: string
  items: { id: string; name: string; price: number; quantity: number }[]
  total: number
}

export type OrderResult = { ok: true; order: ValidOrder } | { ok: false; error: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function fail(error: string): OrderResult {
  return { ok: false, error }
}

/** Проверяет тело запроса и считает сумму по ценам из каталога, а не из запроса. */
export function parseOrder(body: unknown): OrderResult {
  if (!isRecord(body)) return fail('Некорректный запрос')

  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const phone = typeof body.phone === 'string' ? body.phone.trim() : ''
  const comment = typeof body.comment === 'string' ? body.comment.trim() : ''

  if (name.length < 2 || name.length > 80) return fail('Укажите имя')
  const digits = phone.replace(/\D/g, '')
  if (!/^[\d\s()+-]{1,30}$/.test(phone) || digits.length < 10 || digits.length > 15) {
    return fail('Укажите телефон, например +7 700 000 00 00')
  }
  if (comment.length > 500) return fail('Комментарий длиннее 500 символов')

  if (!Array.isArray(body.items) || body.items.length === 0) return fail('Корзина пуста')

  const items: ValidOrder['items'] = []
  const seen = new Set<string>()

  for (const line of body.items as unknown[]) {
    if (!isRecord(line) || typeof line.id !== 'string') return fail('Некорректный товар')
    const product = productsById.get(line.id)
    const quantity = line.quantity
    if (!product || seen.has(line.id)) return fail('Некорректный товар')
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      return fail('Некорректное количество')
    }
    seen.add(line.id)
    items.push({ id: product.id, name: product.name, price: product.price, quantity })
  }

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const tooBig = totalError(total)
  if (tooBig) return fail(tooBig)

  return { ok: true, order: { name, phone, comment, items, total } }
}

/** Статусы заказа: меняет администратор в базе (см. README), покупатель спрашивает у консультанта. */
export const ORDER_STATUSES = {
  new: 'Принят, ждёт подтверждения по телефону',
  confirmed: 'Подтверждён по телефону',
  ready: 'Собран, ждёт выдачи или отправки',
  shipped: 'Передан в службу доставки',
  completed: 'Выдан покупателю',
  cancelled: 'Отменён',
} as const

export type OrderStatus = keyof typeof ORDER_STATUSES

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && Object.hasOwn(ORDER_STATUSES, value)
}

/** Заказ, который лежит в базе. */
export interface StoredOrder {
  id: number
  /** Время записи в UTC, как его хранит SQLite: «2026-12-18 09:30:00». */
  createdAt: string
  phone: string
  /** Любая строка из базы: код из ORDER_STATUSES или то, что вписали руками по ошибке. */
  status: string
  items: { name: string; quantity: number }[]
  total: number
}

/** Телефон для сравнения: последние 10 цифр, чтобы «+7 705…» и «8 705…» считались одним номером. */
export const phoneKey = (phone: string) => phone.replace(/\D/g, '').slice(-10)

/** Черновик заказа консультанта: то, что покупатель видит в карточке и подтверждает. */
export interface OrderDraft {
  items: ValidOrder['items']
  total: number
}

export type DraftResult = { ok: true; draft: OrderDraft } | { ok: false; error: string }

export function isDraftQuantity(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_DRAFT_QUANTITY
}

/**
 * Собирает черновик из строк { id, quantity }: и для карточки, и заново при подтверждении.
 * Названия и цены берёт только из каталога, всё остальное в строках не читает.
 */
export function buildDraft(lines: unknown): DraftResult {
  if (!Array.isArray(lines) || lines.length === 0) return { ok: false, error: 'В заказе нет товаров' }

  const items: ValidOrder['items'] = []
  const seen = new Set<string>()

  for (const line of lines as unknown[]) {
    if (!isRecord(line) || typeof line.id !== 'string') return { ok: false, error: 'Некорректный товар' }
    const product = productsById.get(line.id)
    if (!product || seen.has(line.id)) return { ok: false, error: 'Некорректный товар' }
    if (!isDraftQuantity(line.quantity)) return { ok: false, error: 'Некорректное количество' }
    seen.add(line.id)
    items.push({ id: product.id, name: product.name, price: product.price, quantity: line.quantity })
  }

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const tooBig = totalError(total)
  if (tooBig) return { ok: false, error: tooBig }

  return { ok: true, draft: { items, total } }
}
