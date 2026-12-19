// Память консультанта: короткие вопросы покупателя и ответы на них, чтобы показывать похожие прошлые запросы.
// Хранится только в браузере покупателя (src/useQueryMemory.ts), на сервер не уходит.
//
// Что запоминаем: короткую формулировку вопроса, сколько раз её задавали, обрезанный ответ без цен
// и состав черновика (только id и количество).
// Чего не запоминаем: длинные фразы, номера и телефоны, вопросы о статусе заказа, цены и названия товаров.
// Цены и названия всегда берутся из каталога заново (buildDraft) или от консультанта при повторном вопросе.
import { productsById } from './catalog.ts'
import { GET_ORDER_STATUS, GET_TIME, type ToolCallLog } from './search.ts'
import type { OrderLine } from './order.ts'

/** Длиннее вопрос не запоминаем: «сильно длинные фразы» в память не попадают. */
export const MAX_MEMORY_TEXT = 60
export const MAX_MEMORY_WORDS = 8
/** Сколько записей хранится: когда их больше, уходят самые редкие и давние. */
export const MAX_MEMORY_ENTRIES = 30
/** Длина сохранённого ответа. */
export const MAX_MEMORY_ANSWER = 120
/** Сколько раз нужно задать вопрос, чтобы он считался популярным и получил готовый черновик. */
export const POPULAR_FROM = 2
export const MAX_SUGGESTIONS = 3

export interface MemoryEntry {
  /** Вопрос так, как его впервые задали (последняя формулировка). */
  text: string
  /** Сколько раз его задавали (разные формулировки одного смысла считаются одним вопросом). */
  count: number
  /** Когда задавали в последний раз, миллисекунды. */
  last: number
  /** Начало прошлого ответа без предложений с ценами; нет, если ответ зависит от времени или состоит из цен. */
  answer?: string
  /** Состав последнего черновика: только id и количество. Цены и названия берутся из каталога заново. */
  items?: OrderLine[]
}

// слова, которые есть почти в каждом вопросе и ничего не говорят о его смысле
const FILLER = new Set(
  (
    'и в на у по с к о от до за для из а но или ли ну же бы вы вас вам ваш ваши мне мой меня мы я он она это эти этот то как что какой какая какие какое ' +
    'есть будет были был была можно нужно нужен нужна нужны хочу хотел хотела хотим подскажите скажите покажите пожалуйста привет здравствуйте ' +
    'сколько стоит стоят цена цены цену тенге тг тнг ₸ там тут сейчас еще ещё уже очень просто мои моя моё'
  ).split(' '),
)

/** Основа слова: первые пять букв гасят окончания («джиггер» и «джиггеры» дают одно и то же). */
const STEM_LENGTH = 5

const words = (text: string): string[] =>
  text
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^\p{L}\p{N}₸]+/gu, ' ')
    .split(' ')
    .filter(Boolean)

const stem = (word: string) => word.slice(0, STEM_LENGTH)

/** Основы значимых слов вопроса, без повторов. Если вопрос состоит из одних общих слов, берутся они. */
export function stems(text: string): string[] {
  const all = words(text)
  const meaningful = all.filter((word) => !FILLER.has(word))
  return [...new Set((meaningful.length > 0 ? meaningful : all).map(stem))]
}

/** Ключ вопроса: «Сколько стоит джиггер?» и «цена джиггера» дают один ключ. */
export const memoryKey = (text: string) => stems(text).sort().join(' ')

/** Можно ли запомнить вопрос: короткий, без номеров и телефонов. */
export function isRememberable(text: string): boolean {
  const trimmed = text.trim()
  if (trimmed.length < 2 || trimmed.length > MAX_MEMORY_TEXT) return false
  if (words(trimmed).length > MAX_MEMORY_WORDS) return false
  // телефон и другие длинные номера: личные данные в память не идут (сумма вроде «100 000» короче)
  if (trimmed.replace(/\D/g, '').length >= 7) return false
  return memoryKey(trimmed) !== ''
}

// «3 200 ₸», «3200 тг», «1 500 тенге»
const PRICE = /\d[\d\s\u00a0.,]*\s*(?:₸|(?:тг|тнг|тенге|тенг)(?![\p{L}\p{N}]))/iu

/**
 * Что из ответа можно хранить: первые предложения без цен, не длиннее MAX_MEMORY_ANSWER.
 * Цены в памяти устаревают, поэтому предложения с ними отбрасываются целиком: их назовёт консультант при новом вопросе.
 */
export function rememberableAnswer(answer: string, calls: ToolCallLog[]): string | undefined {
  // время и статус заказа устаревают сразу
  if (calls.some(({ name }) => name === GET_TIME || name === GET_ORDER_STATUS)) return undefined
  const sentences = answer
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => sentence && !PRICE.test(sentence))
  let snippet = ''
  for (const sentence of sentences) {
    const next = snippet ? `${snippet} ${sentence}` : sentence
    if (next.length > MAX_MEMORY_ANSWER) break
    snippet = next
  }
  return snippet || undefined
}

export interface Exchange {
  question: string
  answer: string
  calls: ToolCallLog[]
  /** Состав черновика, если консультант его подготовил. */
  draft?: { items: OrderLine[] }
}

/** Добавляет обмен вопросом и ответом в память и возвращает новый список. Что нельзя запомнить, оставляет как есть. */
export function remember(entries: MemoryEntry[], exchange: Exchange, now = Date.now()): MemoryEntry[] {
  const text = exchange.question.trim().replace(/\s+/g, ' ')
  if (!isRememberable(text) || exchange.calls.some(({ name }) => name === GET_ORDER_STATUS)) return entries

  const key = memoryKey(text)
  const answer = rememberableAnswer(exchange.answer, exchange.calls)
  const items = exchange.draft?.items.map(({ id, quantity }) => ({ id, quantity }))
  const found = entries.find((entry) => memoryKey(entry.text) === key)

  const entry: MemoryEntry = {
    text,
    count: (found?.count ?? 0) + 1,
    last: now,
    answer,
    // состав остаётся прежним, если в этот раз черновика не было
    items: items ?? found?.items,
  }
  const rest = entries.filter((other) => other !== found)
  // самые редкие и давние уходят первыми
  return [entry, ...rest].sort((a, b) => b.count - a.count || b.last - a.last).slice(0, MAX_MEMORY_ENTRIES)
}

/** Состав из памяти, который ещё есть в каталоге: товары, которых больше нет, пропускаются. */
export const availableItems = (items: OrderLine[] | undefined): OrderLine[] => (items ?? []).filter(({ id }) => productsById.has(id))

export const isPopular = (entry: MemoryEntry) => entry.count >= POPULAR_FROM && availableItems(entry.items).length > 0

/**
 * Прошлые вопросы, похожие на то, что покупатель печатает. Последнее слово считается недописанным,
 * поэтому «джи» находит «Сколько стоит джиггер». Нужно совпадение хотя бы по половине слов.
 */
export function similar(entries: MemoryEntry[], typed: string, limit = MAX_SUGGESTIONS): MemoryEntry[] {
  const typedStems = stems(typed)
  if (typedStems.length === 0 || typed.trim().length < 2) return []
  const partial = /[\p{L}\p{N}]$/u.test(typed) ? stem(words(typed).at(-1) ?? '') : ''

  return entries
    .map((entry) => {
      const stored = stems(entry.text)
      const matched = typedStems.filter((word) => stored.includes(word) || (word === partial && stored.some((other) => other.startsWith(word)))).length
      const coverage = matched / typedStems.length
      const precision = matched / stored.length
      return { entry, coverage, score: coverage * 0.6 + precision * 0.4 + Math.min(entry.count, 5) * 0.02 }
    })
    .filter(({ coverage }) => coverage >= 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => entry)
}

/** Самые частые вопросы, пока покупатель ещё ничего не печатает. */
export function popular(entries: MemoryEntry[], limit = MAX_SUGGESTIONS): MemoryEntry[] {
  return entries.filter(isPopular).sort((a, b) => b.count - a.count || b.last - a.last).slice(0, limit)
}

/** Читает то, что лежит в хранилище: всё лишнее и сломанное отбрасывает, длинное не пропускает. */
export function readMemory(raw: unknown): MemoryEntry[] {
  if (!Array.isArray(raw)) return []
  const entries: MemoryEntry[] = []
  for (const item of raw as Partial<MemoryEntry>[]) {
    if (typeof item?.text !== 'string' || !isRememberable(item.text)) continue
    if (typeof item.count !== 'number' || !Number.isInteger(item.count) || item.count < 1) continue
    const items = Array.isArray(item.items)
      ? item.items.filter((line): line is OrderLine => typeof line?.id === 'string' && Number.isInteger(line.quantity) && line.quantity > 0)
      : undefined
    entries.push({
      text: item.text,
      count: item.count,
      last: typeof item.last === 'number' ? item.last : 0,
      answer: typeof item.answer === 'string' ? item.answer.slice(0, MAX_MEMORY_ANSWER) : undefined,
      items: items && items.length > 0 ? items : undefined,
    })
  }
  return entries.slice(0, MAX_MEMORY_ENTRIES)
}
