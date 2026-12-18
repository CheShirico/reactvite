import type { StoredOrder } from '../shared/order.ts'

interface OrderRow {
  id: number
  created_at: string
  phone: string
  items: string
  total: number
  status: string
}

/** Читает заказ из базы. Состав хранится JSON-строкой: если она испорчена, заказ отдаём без состава. */
export async function findOrder(db: D1Database, id: number): Promise<StoredOrder | null> {
  const row = await db.prepare('SELECT id, created_at, phone, items, total, status FROM orders WHERE id = ?').bind(id).first<OrderRow>()
  if (!row) return null

  let items: StoredOrder['items'] = []
  try {
    const parsed: unknown = JSON.parse(row.items)
    if (Array.isArray(parsed)) {
      items = parsed.flatMap((line: { name?: unknown; quantity?: unknown }) =>
        typeof line?.name === 'string' && typeof line.quantity === 'number' ? [{ name: line.name, quantity: line.quantity }] : [],
      )
    }
  } catch {
    // состав для статуса не обязателен
  }

  return { id: row.id, createdAt: row.created_at, phone: row.phone, status: row.status, items, total: row.total }
}
