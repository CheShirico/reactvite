// Что покупатель просил учитывать весь разговор: бюджет и повод. Модель видит только последние сообщения, поэтому
// это запоминает код (сайт — за всю переписку) и напоминает ей с каждым вопросом (worker/consultant.ts).
import { formatPrice } from './catalog.ts'

/** Числа меньше — это не бюджет, а штуки, часы и размеры: самый дешёвый товар стоит 600 ₸. */
const MIN_BUDGET = 500
const MAX_BUDGET = 10_000_000

const TAGS = {
  gift: { label: 'в подарок', said: /в подарок|подарить|подарок|подарка|подарю|на день рождения|на юбилей/iu },
  beginner: { label: 'для новичка', said: /для (?:новичка|начинающего)|новичку|начинающему|я новичок|я начинающ/iu },
  home: { label: 'для дома', said: /для дома|для домашнего/iu },
  bar: { label: 'для бара', said: /для (?:бара|кафе|ресторана|заведения)(?!\p{L})/iu },
}

export type WishTag = keyof typeof TAGS

export interface Wishes {
  budget?: number
  tags: WishTag[]
}

export const NO_WISHES: Wishes = { tags: [] }
/** Пометка в переписке о том, что покупатель убрал запомненное кнопкой. */
export const WISH_NOTE = 'Покупатель отменил бюджет и пожелания.'

const NOT_GIFT = /не в подарок|не для подарка|для себя|(?<!\p{L})себе(?!\p{L})/iu
const NO_BUDGET = /бюджет\p{L}*(?: уже)? не важен|цена не важна|любой бюджет|без бюджета|без ограничени\p{L}* (?:по )?(?:бюджет|цен)|за любую цену/iu

// «3000», «10 000», «5 тысяч», «5к»; единица измерения после числа значит, что это не деньги: «до 500 мл»
const BUDGET = new RegExp(
  String.raw`(?<!\p{L})(?:до|не дороже|не более|не больше|в пределах|максимум|дешевле|бюджет(?:ом)?(?: у меня)?(?:\s*[—–:-])?(?: около| примерно| где-то)?|у меня(?: есть)?(?: только)?)\s+` +
    String.raw`(\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?!\d)(\s*(?:тыс(?:яч\p{L}*|\.)?|[кk](?!\p{L})))?` +
    String.raw`(?!\s*(?:(?:мл|л|см|мм|г|гр|кг|шт|ч)(?!\p{L})|штук|час|минут|январ|феврал|март|апрел|мая|июн|июл|август|сентябр|октябр|ноябр|декабр|год|дн[еяё]|%))`,
  'giu',
)

/** Что запомнено после ещё одной реплики покупателя. Новое слово главнее старого. */
export function updateWishes(wishes: Wishes, text: string): Wishes {
  let { budget } = wishes
  if (NO_BUDGET.test(text)) budget = undefined
  for (const [, digits, thousands] of text.matchAll(BUDGET)) {
    const value = Number(digits.replace(/\D/g, '')) * (thousands ? 1000 : 1)
    if (value >= MIN_BUDGET && value <= MAX_BUDGET) budget = value
  }

  const tags = new Set(wishes.tags)
  for (const [tag, { said }] of Object.entries(TAGS) as [WishTag, (typeof TAGS)[WishTag]][]) {
    if (!said.test(text)) continue
    // дом и бар исключают друг друга: остаётся названное последним
    if (tag === 'home') tags.delete('bar')
    if (tag === 'bar') tags.delete('home')
    tags.add(tag)
  }
  if (NOT_GIFT.test(text)) tags.delete('gift')

  return { budget, tags: [...tags] }
}

export const hasWishes = ({ budget, tags }: Wishes) => budget !== undefined || tags.length > 0

/** «бюджет до 3 000 ₸, в подарок» — для покупателя под полем ввода и для модели. */
export const wishesText = ({ budget, tags }: Wishes) =>
  [...(budget === undefined ? [] : [`бюджет до ${formatPrice(budget)}`]), ...tags.map((tag) => TAGS[tag].label)].join(', ')

/** Разбирает то, что прислал сайт; null, если это не пожелания. */
export function readWishes(value: unknown): Wishes | null {
  if (typeof value !== 'object' || value === null) return null
  const { budget, tags } = value as { budget?: unknown; tags?: unknown }
  if (budget !== undefined && !(typeof budget === 'number' && Number.isInteger(budget) && budget >= MIN_BUDGET && budget <= MAX_BUDGET)) return null
  if (!Array.isArray(tags) || !tags.every((tag): tag is WishTag => typeof tag === 'string' && Object.hasOwn(TAGS, tag))) return null
  return { budget, tags: [...new Set(tags)] }
}
