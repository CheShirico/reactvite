import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHAT_MEMORY, CHAT_TURN_LENGTH, chatHistory, stripPrices, type ChatMessage } from './chat.ts'

const talk = (count: number): ChatMessage[] =>
  Array.from({ length: count }, (_, index) => ({ role: index % 2 === 0 ? 'user' : 'assistant', text: `сообщение ${index + 1}` }))

test('модели уходят только последние 10 сообщений, по порядку', () => {
  const history = chatHistory(talk(14))
  assert.equal(history.length, CHAT_MEMORY)
  assert.equal(history[0].content, 'сообщение 5')
  assert.equal(history.at(-1)?.content, 'сообщение 14')
})

test('пометка о черновике не занимает место сообщения', () => {
  const history = chatHistory([...talk(10), { role: 'note', text: 'Покупатель отменил черновик.' }])
  assert.equal(history.length, CHAT_MEMORY)
  assert.equal(history.at(-1)?.content, 'сообщение 10\n(Покупатель отменил черновик.)')
})

test('десять самых длинных сообщений помещаются в запрос к серверу', () => {
  const history = chatHistory(talk(20).map((message) => ({ ...message, text: 'ё\n'.repeat(2000) })))
  assert.ok(history.every(({ content }) => content.length <= CHAT_TURN_LENGTH))
  assert.ok(JSON.stringify({ question: 'ё'.repeat(500), history }).length < 12_000)
})

test('из прошлого ответа пропадают цены, а названия и порядок остаются', () => {
  const answer = 'В каталоге есть:\n\nСтакан «Рокс» гранёный — 1300 ₸\nСтакан «Рокс» рифлёный — 1 400 ₸'
  assert.equal(stripPrices(answer), 'В каталоге есть:\n\nСтакан «Рокс» гранёный\nСтакан «Рокс» рифлёный')
})

test('цены вырезаются в разных написаниях', () => {
  for (const [text, expected] of [
    ['Бокалы «Рокс», 6 штук — 12 900 тенге.', 'Бокалы «Рокс», 6 штук.'],
    ['2 шт. × 1 400 ₸ = 2 800 ₸', '2 шт.'],
    ['Есть два стакана (от 1300 до 1400 тг)', 'Есть два стакана'],
    ['Стаканы по 1300–1400 ₸', 'Стаканы по'],
    ['Джиггер стоит 3200 тг. Доставка отдельно.', 'Джиггер стоит. Доставка отдельно.'],
    ['Шейкер: 5 500 KZT', 'Шейкер'],
  ]) {
    assert.equal(stripPrices(text), expected)
  }
})

test('числа без тенге остаются: объём, штуки, телефон', () => {
  const answer = 'Объём 300 мл, в наборе 6 штук. Позвоните +7 705 168 79 69.'
  assert.equal(stripPrices(answer), answer)
})

test('ответ из одной цены не становится пустым', () => {
  assert.equal(stripPrices('3200 ₸'), '(назвал цену)')
})
