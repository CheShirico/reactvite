// Проверки памяти консультанта: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { products } from './catalog.ts'
import {
  MAX_MEMORY_ANSWER,
  MAX_MEMORY_ENTRIES,
  MAX_MEMORY_TEXT,
  isPopular,
  popular,
  readMemory,
  remember,
  rememberableAnswer,
  similar,
  type Exchange,
  type MemoryEntry,
} from './memory.ts'

const find = { name: 'find_products', args: {} }
const ask = (question: string, answer = 'Есть такой товар.', extra: Partial<Exchange> = {}): Exchange => ({ question, answer, calls: [find], ...extra })
const learn = (entries: MemoryEntry[], ...exchanges: Exchange[]) => exchanges.reduce((all, exchange, index) => remember(all, exchange, 1000 + index), entries)
const texts = (entries: MemoryEntry[]) => entries.map((entry) => entry.text)

test('похожие вопросы находятся по словам и по началу слова', () => {
  const memory = learn([], ask('Сколько стоит джиггер?'), ask('Какие бокалы есть до 1500 тенге?'), ask('Нужен шейкер для дома'))

  assert.deepEqual(texts(similar(memory, 'цена джиггера')), ['Сколько стоит джиггер?'])
  assert.deepEqual(texts(similar(memory, 'джигг')), ['Сколько стоит джиггер?'])
  assert.deepEqual(texts(similar(memory, 'есть ли бокалы')), ['Какие бокалы есть до 1500 тенге?'])
  assert.deepEqual(texts(similar(memory, 'шейкеры')), ['Нужен шейкер для дома'])
  // слова «сколько стоит» есть почти везде, одних их мало
  assert.deepEqual(similar(memory, 'сколько стоит кофемолка'), [])
  assert.deepEqual(similar(memory, ''), [])
  assert.deepEqual(similar(memory, 'я'), [])
})

test('один и тот же вопрос в другой формулировке считается один раз', () => {
  const memory = learn([], ask('Сколько стоит джиггер?'), ask('цена джиггера'), ask('джиггер сколько стоит'))
  assert.equal(memory.length, 1)
  assert.equal(memory[0]!.count, 3)
  assert.equal(memory[0]!.text, 'джиггер сколько стоит')
})

test('длинные фразы, номера и статус заказа не запоминаются', () => {
  const long = 'Подскажите пожалуйста какой шейкер лучше всего подойдёт для начинающего бармена дома'
  assert.ok(long.length > MAX_MEMORY_TEXT)
  assert.deepEqual(learn([], ask(long)), [])
  assert.deepEqual(learn([], ask('один два три четыре пять шесть семь восемь девять')), [])
  assert.deepEqual(learn([], ask('Мой телефон 8 705 168 79 69')), [])
  assert.deepEqual(learn([], ask('Статус заказа 1', 'Принят.', { calls: [{ name: 'get_order_status', args: {} }] })), [])
  assert.deepEqual(learn([], ask('где мой заказ', 'Нужны номер и телефон.', { calls: [{ name: 'get_order_status', args: {} }] })), [])
  // сумма с пробелом — не телефон
  assert.equal(learn([], ask('Что есть до 100 000 тг')).length, 1)
})

test('в ответе остаются только предложения без цен', () => {
  const answer = 'Есть джиггер 30/60 мл за 3200 ₸. Он двусторонний, с рисками. Второй стоит 1 500 тг.'
  assert.equal(rememberableAnswer(answer, [find]), 'Он двусторонний, с рисками.')
  assert.equal(rememberableAnswer('Стоит 3200 ₸.', [find]), undefined)
  assert.equal(rememberableAnswer('Сейчас закрыто.', [{ name: 'get_time', args: {} }]), undefined)
  assert.ok((rememberableAnswer('Слово '.repeat(100).trim() + '.', []) ?? '').length <= MAX_MEMORY_ANSWER)
  const memory = learn([], ask('Сколько стоит джиггер?', answer))
  assert.ok(!JSON.stringify(memory).match(/₸|тг|3200|1 500/))
})

test('черновик хранит только id и количество, цен и названий в памяти нет', () => {
  const draft = { items: [{ id: 'jigger', quantity: 2, name: 'Джиггер 30/60 мл', price: 3200 }] }
  const memory = learn([], ask('2 джиггера', 'Черновик готов.', { draft }))
  assert.deepEqual(memory[0]!.items, [{ id: 'jigger', quantity: 2 }])
  assert.ok(!JSON.stringify(memory).includes('price'))
  assert.ok(!JSON.stringify(memory).includes('Джиггер 30/60'))
  assert.ok(!JSON.stringify(memory).includes('3200'))
})

test('черновик предлагается только на популярные запросы', () => {
  const draft = { items: [{ id: 'jigger', quantity: 2 }] }
  let memory = learn([], ask('2 джиггера', 'Готово.', { draft }), ask('2 шейкера', 'Готово.', { draft: { items: [{ id: 'boston-shaker', quantity: 2 }] } }))
  assert.deepEqual(popular(memory), [])

  memory = learn(memory, ask('два джиггера', 'Готово.'), ask('2 джиггера', 'Готово.', { draft }))
  const top = popular(memory)
  assert.deepEqual(texts(top), ['2 джиггера'])
  assert.ok(isPopular(top[0]!))
  assert.deepEqual(top[0]!.items, draft.items)
  // популярный вопрос без черновика (цены, график) черновика не получает
  const prices = learn([], ask('график работы'), ask('график работы'))
  assert.deepEqual(popular(prices), [])
})

test('товар, которого больше нет в каталоге, не попадает в черновик', () => {
  const memory = learn([], ...[1, 2].map(() => ask('2 джиггера', 'Готово.', { draft: { items: [{ id: 'jigger', quantity: 2 }, { id: 'gone', quantity: 1 }] } })))
  assert.ok(isPopular(memory[0]!))
  const alone = learn([], ...[1, 2].map(() => ask('кофемолка', 'Готово.', { draft: { items: [{ id: 'gone', quantity: 1 }] } })))
  assert.ok(!isPopular(alone[0]!))
})

test('память не растёт без предела, редкие вопросы уходят первыми', () => {
  const popularQuestion = ask('джиггер')
  const exchanges = [popularQuestion, popularQuestion, ...Array.from({ length: MAX_MEMORY_ENTRIES + 10 }, (_, index) => ask(`кв${String.fromCharCode(1072 + (index % 26))}${String.fromCharCode(1072 + Math.floor(index / 26))} цена`))]
  const memory = learn([], ...exchanges)
  assert.equal(memory.length, MAX_MEMORY_ENTRIES)
  assert.equal(memory[0]!.text, 'джиггер')
})

test('из хранилища читается только допустимое', () => {
  const junk = [
    null,
    { text: 5, count: 1 },
    { text: 'х'.repeat(MAX_MEMORY_TEXT + 1), count: 1 },
    { text: 'телефон 87051687969', count: 1 },
    { text: 'джиггер', count: 0 },
    { text: 'джиггер', count: 2, last: 5, answer: 'а'.repeat(500), items: [{ id: 'jigger', quantity: 2, price: 1 }, { id: 3 }] },
  ]
  const memory = readMemory(junk)
  assert.equal(memory.length, 1)
  assert.equal(memory[0]!.answer!.length, MAX_MEMORY_ANSWER)
  assert.equal(memory[0]!.items!.length, 1)
  assert.deepEqual(readMemory('мусор'), [])
  assert.ok(products.some(({ id }) => id === 'jigger') && products.some(({ id }) => id === 'boston-shaker'))
})
