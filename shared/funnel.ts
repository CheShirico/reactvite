// Воронка консультанта: вопрос → черновик → «Собрать заказ» → «Подтвердить» (товары в корзине) → заказ.
// Считаются сессии, то есть вкладки браузера, а не отдельные сообщения.
export const FUNNEL_EVENTS = ['question', 'draft', 'assemble', 'to_cart', 'order'] as const

export type FunnelEvent = (typeof FUNNEL_EVENTS)[number]

/** Шаг, без которого этот шаг не записывается: заказ без черновика или корзину без сборки так не накрутить. */
export const PREVIOUS_STEP: Record<FunnelEvent, FunnelEvent | null> = {
  question: null,
  draft: 'question',
  assemble: 'draft',
  to_cart: 'assemble',
  order: 'to_cart',
}

/** Эти шаги сервер сам увидеть не может, их присылает сайт. Остальные он записывает сам. */
export const CLIENT_EVENTS: readonly FunnelEvent[] = ['assemble', 'to_cart']

const SESSION = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Номер сессии — случайный UUID, который сайт создаёт сам. Всё остальное отбрасываем. */
export function readSession(value: unknown): string | null {
  return typeof value === 'string' && SESSION.test(value) ? value : null
}

export function isClientEvent(value: unknown): value is FunnelEvent {
  return CLIENT_EVENTS.includes(value as FunnelEvent)
}
