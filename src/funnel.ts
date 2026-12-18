// Воронка консультанта: сайт сообщает серверу шаги, которых тот не видит сам. См. shared/funnel.ts.
import type { FunnelEvent } from '../shared/funnel.ts'

const KEY = 'old-bricks-session'
let fallback: string | undefined

/** Случайный номер вкладки. Живёт, пока вкладка открыта, и не связан с человеком. */
export function funnelSession(): string {
  try {
    let id = sessionStorage.getItem(KEY)
    if (!id) {
      id = crypto.randomUUID()
      sessionStorage.setItem(KEY, id)
    }
    return id
  } catch {
    // Хранилище недоступно (приватный режим): номер живёт до перезагрузки страницы.
    return (fallback ??= crypto.randomUUID())
  }
}

/** Сообщает шаг и не ждёт ответа: счётчик не должен мешать покупателю. */
export function track(event: Extract<FunnelEvent, 'assemble' | 'to_cart'>): void {
  fetch('/api/funnel', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ session: funnelSession(), event }),
    keepalive: true,
  }).catch(() => {})
}
