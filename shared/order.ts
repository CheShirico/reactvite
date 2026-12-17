import { productsById } from './catalog.ts'

export const MAX_QUANTITY = 99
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

  return { ok: true, order: { name, phone, comment, items, total } }
}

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

  return { ok: true, draft: { items, total: items.reduce((sum, item) => sum + item.price * item.quantity, 0) } }
}
