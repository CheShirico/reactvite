// Память разговора с консультантом: переписка видна покупателю целиком, а модели уходят только последние сообщения.
// Цены из прошлых ответов вырезает сервер (worker/consultant.ts): модель берёт их только из find_products.
import type { ChatTurn, ToolCallLog } from './search.ts'

/** Сколько последних сообщений (вопросы и ответы вместе) консультант помнит. */
export const CHAT_MEMORY = 10
/** Длина одного сообщения в памяти: десять таких с запасом помещаются в запрос (MAX_BODY_LENGTH в worker/index.ts). */
export const CHAT_TURN_LENGTH = 600

/** Пометки в переписке о том, что товары из черновика убраны кнопками. */
export const DRAFT_NOTES = {
  cancelled: 'Покупатель отменил черновик.',
  emptied: 'Покупатель убрал из черновика все товары.',
  moved: 'Покупатель переложил товары из черновика в корзину.',
}

export interface ChatMessage {
  /** note — что покупатель сделал с черновиком кнопками: отменил, переложил в корзину. */
  role: 'user' | 'assistant' | 'note'
  text: string
  /** Вызовы функций для этого ответа: журнал под ним. */
  calls?: ToolCallLog[]
}

/**
 * Что из переписки отправить вместе с вопросом. Пометки о действиях с черновиком в счёт сообщений не идут:
 * они дописываются к сообщению, после которого сделаны, иначе модель вернула бы в черновик убранные товары.
 */
export function chatHistory(messages: ChatMessage[]): ChatTurn[] {
  const turns: ChatTurn[] = []
  for (const { role, text } of messages) {
    if (role !== 'note') turns.push({ role, content: text.slice(0, CHAT_TURN_LENGTH) })
    else if (turns.length > 0) turns[turns.length - 1].content += `\n(${text})`
  }
  return turns.slice(-CHAT_MEMORY)
}

// «12 900», «1300», «1,5»
const NUMBER = String.raw`(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+(?:[.,]\d+)?)`
const CURRENCY = String.raw`(?:₸|(?:тенге|теңге|тенг|тнг|тг|KZT)(?![\p{L}\p{N}]))`
// сумма вместе с диапазоном и знаком перед ней: «— 1 400 ₸», «(от 1300 до 1400 тг)», «= 2 800 ₸»
const PRICE = new RegExp(
  String.raw`(?:[ \t]*[—–:=×(-])?[ \t]*(?:от[ \t]+${NUMBER}[ \t]+до[ \t]+|${NUMBER}[—–-])?${NUMBER}[ \u00a0\u202f]*${CURRENCY}\)?`,
  'giu',
)

/** Есть ли в тексте сумма в тенге. */
export const hasPrice = (text: string) => text.search(PRICE) !== -1

/** Убирает из прошлого ответа суммы в тенге. Названия товаров и их порядок остаются: по ним понятно, что такое «второй». */
export function stripPrices(text: string): string {
  const stripped = text.replace(PRICE, '').trim()
  return stripped || '(назвал цену)'
}
