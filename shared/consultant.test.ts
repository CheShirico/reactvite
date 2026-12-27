import assert from 'node:assert/strict'
import { test } from 'node:test'
import { consult, type ModelRunner } from '../worker/consultant.ts'

type Messages = { role: string; content?: string }[]

/** Вместо модели: отдаёт заготовленные сообщения по очереди и запоминает, что ей прислали. */
function fake(...replies: object[]) {
  const seen: Messages[] = []
  const ai = {
    run: async (_model: string, input: { messages: Messages }) => {
      seen.push([...input.messages])
      return { choices: [{ message: replies[seen.length - 1] }] }
    },
  } as unknown as ModelRunner
  return { ai, seen }
}

const search = { content: '', tool_calls: [{ id: '1', type: 'function', function: { name: 'find_products', arguments: '{}' } }] }

test('цена без поиска: код ищет сам и модель отвечает заново', async () => {
  const { ai, seen } = fake({ content: 'Шейкер «Коблер» за 5555 ₸' }, { content: 'Шейкер «Коблер» за 8900 ₸' })
  const reply = await consult(ai, 'У вас есть шейкеры?')
  assert.equal(reply.answer, 'Шейкер «Коблер» за 8900 ₸')
  assert.equal(reply.calls.length, 1)
  assert.equal(reply.calls[0].name, 'find_products')
  assert.equal(reply.calls[0].forced, true)
  // во второй раз модель видит настоящие цены и не видит свой выдуманный ответ
  const second = seen[1]
  assert.equal(second.at(-1)?.role, 'tool')
  assert.match(second.at(-1)?.content ?? '', /8900/)
  assert.ok(second.every(({ content }) => !content?.includes('5555')))
})

test('повторная проверка делается один раз', async () => {
  const { ai, seen } = fake({ content: 'Стоит 100 ₸' }, { content: 'Стоит 200 ₸' })
  const reply = await consult(ai, 'Сколько стоит джиггер?')
  assert.equal(seen.length, 2)
  assert.equal(reply.answer, 'Стоит 200 ₸')
})

test('после обычного поиска и в ответе без цен повторного вызова нет', async () => {
  const sourced = fake(search, { content: 'Джиггер за 3200 ₸' })
  assert.equal((await consult(sourced.ai, 'Сколько стоит джиггер?')).calls[0].forced, undefined)
  assert.equal(sourced.seen.length, 2)

  const plain = fake({ content: 'Здравствуйте! Чем помочь?' })
  assert.deepEqual((await consult(plain.ai, 'Привет')).calls, [])
  assert.equal(plain.seen.length, 1)
})
