import assert from 'node:assert/strict'
import { test } from 'node:test'
import { productsById } from './catalog.ts'
import { productGuide } from './guide.ts'
import { runToolCall } from './search.ts'

test('сведения есть только о товарах из каталога', () => {
  for (const id of Object.keys(productGuide)) assert.ok(productsById.has(id), id)
})

test('поиск шейкеров отдаёт цены, описания и сведения о виде товара', async () => {
  const { content } = await runToolCall('find_products', '{"category":"Шейкеры"}')
  const { products } = JSON.parse(content)
  assert.equal(products.length, 2)
  for (const product of products) assert.ok(product.price_kzt && product.description && product.about)
})

test('у товара без сведений поля about нет', async () => {
  const { content } = await runToolCall('find_products', '{}')
  const tongs = JSON.parse(content).products.find((product: { name: string }) => product.name === 'Щипцы для льда')
  assert.ok(tongs)
  assert.equal('about' in tongs, false)
})
