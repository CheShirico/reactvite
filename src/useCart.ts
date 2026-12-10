import { useEffect, useState } from 'react'
import { productsById } from '../shared/catalog.ts'
import { MAX_QUANTITY } from '../shared/order.ts'

const STORAGE_KEY = 'old-bricks-cart'

export type Cart = Record<string, number>

// Сохранённая корзина могла устареть: берём только существующие товары.
function loadCart(): Cart {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    const cart: Cart = {}
    for (const [id, quantity] of Object.entries(saved ?? {})) {
      if (productsById.has(id) && Number.isInteger(quantity) && (quantity as number) > 0) {
        cart[id] = Math.min(quantity as number, MAX_QUANTITY)
      }
    }
    return cart
  } catch {
    return {}
  }
}

export function useCart() {
  const [cart, setCart] = useState<Cart>(loadCart)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
    } catch {
      // Хранилище недоступно (приватный режим): корзина живёт до закрытия вкладки.
    }
  }, [cart])

  function setQuantity(id: string, quantity: number) {
    setCart((current) => {
      const next = { ...current }
      if (quantity > 0) next[id] = Math.min(quantity, MAX_QUANTITY)
      else delete next[id]
      return next
    })
  }

  const lines = Object.entries(cart).flatMap(([id, quantity]) => {
    const product = productsById.get(id)
    return product ? [{ product, quantity }] : []
  })

  return {
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    total: lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0),
    quantityOf: (id: string) => cart[id] ?? 0,
    setQuantity,
    clear: () => setCart({}),
  }
}
