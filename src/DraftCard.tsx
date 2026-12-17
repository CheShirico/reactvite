import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CircleAlertIcon, CircleCheckIcon, LoaderCircleIcon } from 'lucide-react'
import { formatPrice } from '../shared/catalog.ts'
import type { OrderDraft } from '../shared/order.ts'

export type DraftState =
  | { status: 'draft'; error: string }
  | { status: 'sending' }
  | { status: 'cancelled' }
  | { status: 'accepted'; number: string; total: number }

const titles: Record<DraftState['status'], string> = {
  draft: 'Черновик заказа',
  sending: 'Черновик заказа',
  cancelled: 'Черновик отменён',
  accepted: 'Заказ принят',
}

interface Props {
  draft: OrderDraft
  state: DraftState
  onChange: (state: DraftState) => void
}

/** Карточка под ответом консультанта: заказ создаётся только по кнопке «Подтвердить». */
export function DraftCard({ draft, state, onChange }: Props) {
  async function confirm() {
    onChange({ status: 'sending' })
    try {
      const response = await fetch('/api/orders/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        // только товары и количество: сумму сервер считает сам
        body: JSON.stringify({ items: draft.items.map(({ id, quantity }) => ({ id, quantity })) }),
        signal: AbortSignal.timeout(15_000),
      })
      const data: { number?: string; total?: number; error?: string } = await response.json()
      if (!response.ok || data.number === undefined || data.total === undefined) {
        onChange({ status: 'draft', error: data.error ?? 'Не удалось оформить заказ' })
      } else {
        onChange({ status: 'accepted', number: data.number, total: data.total })
      }
    } catch {
      onChange({ status: 'draft', error: 'Нет связи с сервером, попробуйте ещё раз' })
    }
  }

  const sending = state.status === 'sending'
  const total = state.status === 'accepted' ? state.total : draft.total

  return (
    <Card size="sm" className="mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {state.status === 'accepted' && <CircleCheckIcon className="size-4 text-primary" />}
          {titles[state.status]}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y border-y">
          {draft.items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="font-medium">{item.name}</p>
                <p className="text-muted-foreground">
                  {item.quantity} шт. × {formatPrice(item.price)}
                </p>
              </div>
              <p className="shrink-0 tabular-nums">{formatPrice(item.price * item.quantity)}</p>
            </li>
          ))}
        </ul>

        <p className="flex items-center justify-between text-base">
          <span>Итого</span>
          <strong className="text-xl font-semibold">{formatPrice(total)}</strong>
        </p>

        {state.status === 'accepted' && (
          <p>
            Номер заказа — <strong>№ {state.number}</strong>
          </p>
        )}
        {state.status === 'cancelled' && <p className="text-muted-foreground">Заказ не оформлен.</p>}
        {state.status === 'draft' && state.error && (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}

        {(state.status === 'draft' || sending) && (
          <div className="grid grid-cols-2 gap-2">
            <Button size="lg" onClick={() => void confirm()} disabled={sending}>
              {sending && <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />}
              Подтвердить
            </Button>
            <Button size="lg" variant="outline" onClick={() => onChange({ status: 'cancelled' })} disabled={sending}>
              Отменить
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
