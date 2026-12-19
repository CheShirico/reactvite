import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { CircleAlertIcon, CircleCheckIcon, LoaderCircleIcon, XIcon } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { formatPrice } from '../shared/catalog.ts'
import { parseOrder, totalError, type OrderRequest } from '../shared/order.ts'
import { funnelSession } from './funnel.ts'
import { ProductImage } from './ProductImage.tsx'
import { Stepper } from './Stepper.tsx'
import type { useCart } from './useCart.ts'
import { useMediaQuery } from './useMediaQuery.ts'

interface Props {
  open: boolean
  onClose: () => void
  cart: ReturnType<typeof useCart>
}

const emptyContact = { name: '', phone: '', comment: '' }

export function CartDialog({ open, onClose, cart }: Props) {
  const wide = useMediaQuery('(min-width: 640px)')
  // Набранные имя и телефон живут здесь: содержимое панели при закрытии удаляется из страницы.
  const [contact, setContact] = useState(emptyContact)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [orderId, setOrderId] = useState<number | null>(null)

  function close() {
    setOrderId(null)
    setError('')
    onClose()
  }

  function field(key: keyof typeof emptyContact) {
    return {
      id: `order-${key}`,
      name: key,
      value: contact[key],
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setContact({ ...contact, [key]: event.target.value }),
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = sendOrder()
    // если форму заполнял ИИ-агент (WebMCP), ему нужен ответ о результате
    const native = event.nativeEvent as SubmitEvent & { agentInvoked?: boolean; respondWith?: (response: Promise<string>) => void }
    if (native.agentInvoked) native.respondWith?.(result)
  }

  async function sendOrder(): Promise<string> {
    const order: OrderRequest = {
      ...contact,
      items: cart.lines.map(({ product, quantity }) => ({ id: product.id, quantity })),
    }

    const checked = parseOrder(order)
    if (!checked.ok) {
      setError(checked.error)
      return checked.error
    }

    setSending(true)
    setError('')
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        // номер вкладки связывает заказ с консультантом (воронка), личных данных в нём нет
        body: JSON.stringify({ ...order, session: funnelSession() }),
      })
      const data: { id?: number; error?: string } = await response.json()
      if (!response.ok || data.id === undefined) {
        const message = data.error ?? 'Не удалось отправить заказ'
        setError(message)
        return message
      }
      setOrderId(data.id)
      setContact(emptyContact)
      cart.clear()
      return `Заказ № ${data.id} принят`
    } catch {
      const message = 'Нет связи с сервером, попробуйте ещё раз'
      setError(message)
      return message
    } finally {
      setSending(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !next && close()}>
      <SheetContent
        // на телефоне корзина выезжает снизу, на широком экране — справа
        side={wide ? 'right' : 'bottom'}
        showCloseButton={false}
        aria-describedby={undefined}
        className="gap-0 overflow-y-auto data-[side=bottom]:max-h-[92dvh] data-[side=bottom]:rounded-t-2xl data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <SheetHeader className="sticky top-0 z-10 flex-row items-center justify-between bg-popover">
          <SheetTitle className="text-lg">{orderId === null ? 'Корзина' : 'Заказ принят'}</SheetTitle>
          <SheetClose asChild>
            <Button variant="ghost" size="icon-lg" aria-label="Закрыть корзину">
              <XIcon />
            </Button>
          </SheetClose>
        </SheetHeader>

        <div className="px-4 pb-[calc(24px+env(safe-area-inset-bottom))]">
          {orderId !== null ? (
            <Alert role="status">
              <CircleCheckIcon />
              <AlertDescription className="text-foreground">
                Номер заказа — <strong>№ {orderId}</strong>. Мы позвоним, чтобы подтвердить его. Оплата при получении. Статус заказа можно узнать у консультанта: назовите ему номер и свой телефон.
              </AlertDescription>
            </Alert>
          ) : cart.lines.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-8">
              <p className="text-muted-foreground">В корзине пока пусто.</p>
              <Button onClick={close}>
                Выбрать товары
              </Button>
            </div>
          ) : (
            <>
              <ul className="divide-y border-b">
                {cart.lines.map(({ product, quantity }) => (
                  <li key={product.id} className="flex items-center gap-3 py-3">
                    <ProductImage product={product} className="size-14 shrink-0 rounded-lg max-[359px]:hidden" sizes="56px" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{product.name}</p>
                      <p className="text-muted-foreground">{formatPrice(product.price * quantity)}</p>
                    </div>
                    <Stepper name={product.name} quantity={quantity} onChange={(next) => cart.setQuantity(product.id, next)} />
                  </li>
                ))}
              </ul>

              <p className="flex items-center justify-between py-4 text-base">
                <span>Итого</span>
                <strong className="text-2xl font-semibold">{formatPrice(cart.total)}</strong>
              </p>
              {totalError(cart.total) && (
                <Alert variant="destructive" className="mb-4">
                  <CircleAlertIcon />
                  <AlertDescription>{totalError(cart.total)}</AlertDescription>
                </Alert>
              )}

              <form
                className="flex flex-col gap-4"
                onSubmit={submit}
                noValidate
                toolname="place_order"
                tooldescription="Оформить заказ на товары из корзины. Отправку подтверждает покупатель кнопкой «Оформить заказ»."
              >
                <div className="flex flex-col gap-2">
                  <Label htmlFor="order-name">Имя</Label>
                  <Input {...field('name')} toolparamdescription="Имя покупателя" autoComplete="name" maxLength={80} required />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="order-phone">Телефон</Label>
                  <Input
                    {...field('phone')}
                    type="tel"
                    toolparamdescription="Телефон для подтверждения заказа, например +7 700 000 00 00"
                    autoComplete="tel"
                    maxLength={30}
                    placeholder="+7 700 000 00 00"
                    required
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="order-comment">Комментарий</Label>
                  <Textarea {...field('comment')} toolparamdescription="Необязательный комментарий к заказу" rows={2} maxLength={500} />
                </div>
                {error && (
                  <Alert variant="destructive">
                    <CircleAlertIcon />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                <Button type="submit" size="lg" disabled={sending}>
                  {sending && <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />}
                  {sending ? 'Отправляем…' : 'Оформить заказ'}
                </Button>
                <p className="text-xs text-muted-foreground">Оформляя заказ, вы соглашаетесь на обработку имени и телефона для связи по нему.</p>
              </form>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
