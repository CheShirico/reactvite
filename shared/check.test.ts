import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parseChecks, parseQuestions } from './check.ts'

test('вопросы читаются из файла без номеров и комментариев', () => {
  assert.deepEqual(parseQuestions('# заголовок\r\n\r\n1. Товар тот же?\r\n2) Лишнего нет?\r\nЦвет тот же?\r\n'), ['Товар тот же?', 'Лишнего нет?', 'Цвет тот же?'])
  assert.ok(parseQuestions(readFileSync(new URL('../check-questions.txt', import.meta.url), 'utf8')).length > 0)
})

test('ответы модели разбираются по порядку вопросов', () => {
  const reply = '```json\n{"answers":[{"answer":"Да","reason":"Тот же."},{"answer":"нет","reason":"Есть лишнее."}]}\n```'
  assert.deepEqual(parseChecks(reply, ['а?', 'б?']), [
    { question: 'а?', yes: true, reason: 'Тот же.' },
    { question: 'б?', yes: false, reason: 'Есть лишнее.' },
  ])
})

test('неполный или другой ответ не принимается', () => {
  for (const reply of ['', 'да', '{"answers":[]}', '{"answers":[{"answer":"возможно","reason":"?"}]}', '{"answers":[{"answer":"да"}]}']) assert.equal(parseChecks(reply, ['а?']), null)
})
