import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatPrice } from '../shared/catalog.ts'
import { PHONE } from '../shared/contacts.ts'
import { MAX_DRAFT_QUANTITY, MAX_ORDER_TOTAL, type OrderDraft } from '../shared/order.ts'
import { Stepper } from './Stepper.tsx'

/** draft — покупатель меняет состав, final — просим разрешение на итоговый заказ. */
export type DraftStage = 'draft' | 'final' | 'cancelled'

const titles: Record<DraftStage, string> = {
  draft: 'Черновик заказа',
  final: 'Итоговый заказ',
  cancelled: 'Черновик отменён',
}

interface Props {
  draft: OrderDraft
  stage: DraftStage
  /** Консультант отвечает и может заменить черновик: кнопки на это время выключены. */
  busy: boolean
  cartCount: number
  cartTotal: number
  onQuantity: (id: string, quantity: number) => void
  onStage: (stage: DraftStage) => void
  onConfirm: () => void
}

/** Карточка под ответом консультанта: сбор заказа и разрешение на итоговый. */
export function DraftCard({ draft, stage, busy, cartCount, cartTotal, onQuantity, onStage, onConfirm }: Props) {
  const units = draft.items.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <Card size="sm" className="mt-4">
      <CardHeader>
        <CardTitle>{titles[stage]}</CardTitle>
      </CardHeader>
      <CardContent>
        <fieldset disabled={busy} className="flex min-w-0 flex-col gap-3">
          <ul className="divide-y border-y">
            {draft.items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{item.name}</p>
                  <p className="text-muted-foreground">
                    {item.quantity} шт. × {formatPrice(item.price)} = <span className="whitespace-nowrap">{formatPrice(item.price * item.quantity)}</span>
                  </p>
                </div>
                {stage === 'draft' && (
                  <Stepper
                    name={item.name}
                    quantity={item.quantity}
                    // «+» выключается, когда сумма заказа дошла до предела
                    max={Math.min(MAX_DRAFT_QUANTITY, item.quantity + Math.floor((MAX_ORDER_TOTAL - draft.total) / item.price))}
                    onChange={(next) => onQuantity(item.id, next)}
                  />
                )}
              </li>
            ))}
          </ul>

          <p className="text-muted-foreground">
            Позиций: {draft.items.length}, всего штук: {units}
          </p>
          <p className="flex items-center justify-between text-base">
            <span>Итого</span>
            <strong className="text-xl font-semibold">{formatPrice(draft.total)}</strong>
          </p>

          {stage === 'draft' && (
            <p className="text-xs text-muted-foreground">
              Через сайт можно заказать не больше чем на {formatPrice(MAX_ORDER_TOTAL)}. Крупный заказ оформляют по телефону {PHONE}.
            </p>
          )}

          {stage === 'draft' && (
            <div className="grid grid-cols-2 gap-2">
              <Button size="lg" onClick={() => onStage('final')}>
                Собрать заказ
              </Button>
              <Button size="lg" variant="outline" onClick={() => onStage('cancelled')}>
                Отменить
              </Button>
            </div>
          )}

          {stage === 'final' && (
            <>
              <p>Подтверждаете итоговый заказ? Откроется корзина: там нужно указать имя и телефон.</p>
              {cartCount > 0 && (
                <p className="text-muted-foreground">
                  В корзине уже есть товары ({cartCount} шт. на {formatPrice(cartTotal)}), они тоже войдут в заказ: всего{' '}
                  {formatPrice(cartTotal + draft.total)}.
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Button size="lg" onClick={onConfirm}>
                  Подтвердить
                </Button>
                <Button size="lg" variant="outline" onClick={() => onStage('draft')}>
                  Назад
                </Button>
              </div>
            </>
          )}

          {stage === 'cancelled' && <p className="text-muted-foreground">Заказ не оформлен.</p>}
        </fieldset>
      </CardContent>
    </Card>
  )
}
