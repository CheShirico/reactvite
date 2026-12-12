import { useEffect, useRef, useState, type FormEvent } from 'react'
import { formatPrice } from '../shared/catalog.ts'
import { parseOrder, type OrderRequest } from '../shared/order.ts'
import { CloseIcon } from './Icons.tsx'
import { ProductImage } from './ProductImage.tsx'
import { Stepper } from './Stepper.tsx'
import type { useCart } from './useCart.ts'

interface Props {
  open: boolean
  onClose: () => void
  cart: ReturnType<typeof useCart>
}

export function CartDialog({ open, onClose, cart }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [orderId, setOrderId] = useState<number | null>(null)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) element.showModal()
    if (!open && element.open) element.close()
  }, [open])

  function close() {
    setOrderId(null)
    setError('')
    onClose()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const order: OrderRequest = {
      name: String(form.get('name') ?? ''),
      phone: String(form.get('phone') ?? ''),
      comment: String(form.get('comment') ?? ''),
      items: cart.lines.map(({ product, quantity }) => ({ id: product.id, quantity })),
    }

    const checked = parseOrder(order)
    if (!checked.ok) {
      setError(checked.error)
      return
    }

    setSending(true)
    setError('')
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(order),
      })
      const data: { id?: number; error?: string } = await response.json()
      if (!response.ok || data.id === undefined) {
        setError(data.error ?? 'Не удалось отправить заказ')
        return
      }
      setOrderId(data.id)
      cart.clear()
    } catch {
      setError('Нет связи с сервером, попробуйте ещё раз')
    } finally {
      setSending(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      className="cart"
      aria-labelledby="cart-title"
      onClose={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div className="cart-body">
        <header className="cart-header">
          <h2 id="cart-title">{orderId === null ? 'Корзина' : 'Заказ принят'}</h2>
          <button type="button" className="icon-button" onClick={close} aria-label="Закрыть корзину">
            <CloseIcon />
          </button>
        </header>

        {orderId !== null ? (
          <p role="status">
            Номер заказа — <strong>№ {orderId}</strong>. Мы позвоним, чтобы подтвердить его. Оплата при получении.
          </p>
        ) : cart.lines.length === 0 ? (
          <div className="empty">
            <p className="muted">В корзине пока пусто.</p>
            <button type="button" className="button primary" onClick={close}>
              Выбрать товары
            </button>
          </div>
        ) : (
          <>
            <ul className="cart-lines">
              {cart.lines.map(({ product, quantity }) => (
                <li key={product.id}>
                  <div className="cart-thumb">
                    <ProductImage product={product} />
                  </div>
                  <div className="cart-line-text">
                    <p>{product.name}</p>
                    <p className="muted">{formatPrice(product.price * quantity)}</p>
                  </div>
                  <Stepper name={product.name} quantity={quantity} onChange={(next) => cart.setQuantity(product.id, next)} />
                </li>
              ))}
            </ul>

            <p className="total">
              <span>Итого</span>
              <strong>{formatPrice(cart.total)}</strong>
            </p>

            <form className="checkout" onSubmit={submit} noValidate>
              <label>
                Имя
                <input name="name" autoComplete="name" maxLength={80} required />
              </label>
              <label>
                Телефон
                <input name="phone" type="tel" autoComplete="tel" maxLength={30} placeholder="+7 700 000 00 00" required />
              </label>
              <label>
                Комментарий
                <textarea name="comment" rows={2} maxLength={500} />
              </label>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button type="submit" className="button primary" disabled={sending}>
                {sending ? 'Отправляем…' : 'Оформить заказ'}
              </button>
              <p className="muted small">Оформляя заказ, вы соглашаетесь на обработку имени и телефона для связи по нему.</p>
            </form>
          </>
        )}
      </div>
    </dialog>
  )
}
