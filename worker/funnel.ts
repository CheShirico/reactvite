import { PREVIOUS_STEP, type FunnelEvent } from '../shared/funnel.ts'

/**
 * Записывает шаг воронки один раз на сессию и только если предыдущий шаг уже есть.
 * Ошибка базы не должна мешать покупателю, поэтому наружу она не выходит.
 */
export async function recordFunnel(db: D1Database, session: string, event: FunnelEvent): Promise<void> {
  const previous = PREVIOUS_STEP[event]
  try {
    await db
      .prepare(
        `INSERT OR IGNORE INTO funnel_events (session, event)
         SELECT ?, ? WHERE ? IS NULL OR EXISTS (SELECT 1 FROM funnel_events WHERE session = ? AND event = ?)`,
      )
      .bind(session, event, previous, session, previous)
      .run()
  } catch (cause) {
    console.error('Не записан шаг воронки', cause)
  }
}
