import { useEffect, useRef } from 'react'
import { categories, products, productsById } from '../shared/catalog.ts'
import { MAX_QUANTITY } from '../shared/order.ts'
import type { useCart } from './useCart.ts'

// Инструменты для ИИ-агентов (WebMCP). Браузер без поддержки их просто не получает.
// Агент может найти товары, наполнить корзину и открыть форму, а заказ отправляет человек.

interface Tool {
  name: string
  description: string
  inputSchema: object
  annotations?: { readOnlyHint?: boolean }
  execute: (input: Record<string, unknown>) => string
}

declare global {
  interface Document {
    modelContext?: { registerTool(tool: Tool, options?: { signal?: AbortSignal }): unknown }
  }
}

const noInput = { type: 'object', properties: {} }

export function useWebMcp(cart: ReturnType<typeof useCart>, openCart: () => void) {
  // инструменты регистрируются один раз, а читают всегда свежую корзину
  const latest = useRef({ cart, openCart })
  useEffect(() => {
    latest.current = { cart, openCart }
  })

  useEffect(() => {
    const context = document.modelContext
    if (!context) return

    const tools: Tool[] = [
      {
        name: 'search_products',
        description: 'Найти барные аксессуары в каталоге по названию, описанию или категории. Цены в тенге.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Часть названия или описания' },
            category: { type: 'string', enum: [...categories] },
          },
        },
        annotations: { readOnlyHint: true },
        execute: ({ query, category }) => {
          const needle = typeof query === 'string' ? query.trim().toLowerCase() : ''
          const found = products.filter(
            (product) =>
              (!category || product.category === category) &&
              `${product.name} ${product.description}`.toLowerCase().includes(needle),
          )
          return JSON.stringify(found.map(({ id, name, description, category, price }) => ({ id, name, description, category, price })))
        },
      },
      {
        name: 'view_cart',
        description: 'Показать товары в корзине и общую сумму в тенге.',
        inputSchema: noInput,
        annotations: { readOnlyHint: true },
        execute: () => {
          const { lines, total } = latest.current.cart
          return JSON.stringify({ lines: lines.map(({ product, quantity }) => ({ id: product.id, name: product.name, quantity })), total })
        },
      },
      {
        name: 'set_cart_quantity',
        description: 'Положить товар в корзину или изменить его количество. 0 убирает товар.',
        inputSchema: {
          type: 'object',
          properties: {
            productId: { type: 'string', enum: products.map((product) => product.id) },
            quantity: { type: 'integer', minimum: 0, maximum: MAX_QUANTITY },
          },
          required: ['productId', 'quantity'],
        },
        execute: ({ productId, quantity }) => {
          const product = typeof productId === 'string' ? productsById.get(productId) : undefined
          if (!product) return 'Такого товара нет'
          if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) {
            return `Количество — целое число от 0 до ${MAX_QUANTITY}`
          }
          latest.current.cart.setQuantity(product.id, quantity)
          return `${product.name}: в корзине ${quantity}`
        },
      },
      {
        name: 'open_checkout',
        description: 'Открыть корзину с формой заказа, чтобы покупатель проверил и отправил его.',
        inputSchema: noInput,
        execute: () => {
          latest.current.openCart()
          return 'Корзина открыта. Заказ отправляет покупатель.'
        },
      },
    ]

    const controller = new AbortController()
    for (const tool of tools) {
      void (async () => context.registerTool(tool, { signal: controller.signal }))().catch((cause) =>
        console.warn('WebMCP: не удалось зарегистрировать ' + tool.name, cause),
      )
    }
    return () => controller.abort()
  }, [])
}
