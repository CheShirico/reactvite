import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NO_WISHES, readWishes, updateWishes, wishesText, type Wishes } from './wishes.ts'

const after = (...texts: string[]): Wishes => texts.reduce(updateWishes, NO_WISHES)

test('бюджет из разных формулировок', () => {
  for (const [text, budget] of [
    ['Какие роксы есть до 3000?', 3000],
    ['не дороже 10 000 ₸', 10000],
    ['бюджет около 5 тысяч', 5000],
    ['в пределах 7к', 7000],
    ['у меня есть только 4000', 4000],
    ['от 3000 до 8000 тенге', 8000],
    ['Бюджет: 1500', 1500],
    ['до 3000 лучше', 3000],
  ] as const)
    assert.equal(after(text).budget, budget, text)
})

test('числа, которые не бюджет', () => {
  for (const text of [
    'Есть шейкер до 500 мл?',
    'Стакан до 1000 мл',
    'Вы работаете до 22:00?',
    'Успеете до 30 декабря?',
    'Действует до 2027 года',
    'Не больше 2 штук',
    'Где мой заказ номер 1500?',
    'Мне до 5 коктейлей на вечер',
  ])
    assert.equal(after(text).budget, undefined, text)
})

test('новое слово главнее, бюджет можно снять', () => {
  assert.equal(after('до 3000', 'А бостон?', 'хорошо, до 12000').budget, 12000)
  assert.equal(after('до 3000', 'Сколько стоит бостон?').budget, 3000)
  assert.equal(after('до 3000', 'Бюджет не важен').budget, undefined)
})

test('повод: подарок, новичок, дом и бар', () => {
  assert.deepEqual(after('Что подарить другу?', 'Он новичок, для новичка что есть?').tags, ['gift', 'beginner'])
  assert.deepEqual(after('Что взять для дома?', 'Нет, для бара').tags, ['bar'])
  assert.deepEqual(after('Нужен подарок', 'Хотя возьму себе').tags, [])
  // название набора и вопрос о часах бара пожеланиями не являются
  assert.deepEqual(after('Чем отличается набор новичка от набора бармена?', 'Какие часы работы бара?').tags, [])
})

test('текст напоминания и проверка присланного', () => {
  assert.equal(wishesText(after('Подарок до 3000')).replace(/\s/g, ' '), 'бюджет до 3 000 ₸, в подарок')
  assert.deepEqual(readWishes({ budget: 3000, tags: ['gift', 'gift'] }), { budget: 3000, tags: ['gift'] })
  for (const bad of [null, {}, { tags: ['forget'] }, { budget: '3000', tags: [] }, { budget: 1, tags: [] }]) assert.equal(readWishes(bad), null)
})
