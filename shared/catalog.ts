// Каталог общий для сайта и Worker: цены в заказе считает сервер по этому списку.
// Товары и цены примерные — замените на свои.

export const categories = ['Шейкеры', 'Инструменты', 'Бокалы', 'Наборы'] as const

export type Category = (typeof categories)[number]

export type ArtKind =
  | 'cobbler'
  | 'boston'
  | 'jigger'
  | 'spoon'
  | 'strainer'
  | 'muddler'
  | 'pourer'
  | 'mat'
  | 'rocks'
  | 'coupe'
  | 'set'

export interface Product {
  id: string
  name: string
  description: string
  category: Category
  /** Цена в тенге, целое число. */
  price: number
  art: ArtKind
}

export const products: Product[] = [
  { id: 'cobbler-shaker', name: 'Шейкер «Коблер», 500 мл', description: 'Нержавеющая сталь, встроенное ситечко. Для дома и первых коктейлей.', category: 'Шейкеры', price: 8900, art: 'cobbler' },
  { id: 'boston-shaker', name: 'Шейкер «Бостон»', description: 'Два стальных стакана 830 и 530 мл с утяжелённым дном.', category: 'Шейкеры', price: 11500, art: 'boston' },
  { id: 'jigger', name: 'Джиггер 30/60 мл', description: 'Двусторонний мерный стаканчик с рисками внутри.', category: 'Инструменты', price: 3200, art: 'jigger' },
  { id: 'bar-spoon', name: 'Барная ложка, 40 см', description: 'Витая ручка для плавного размешивания и слоёв.', category: 'Инструменты', price: 2400, art: 'spoon' },
  { id: 'strainer', name: 'Стрейнер Хоторна', description: 'Пружина плотно прилегает к шейкеру и держит лёд.', category: 'Инструменты', price: 3900, art: 'strainer' },
  { id: 'muddler', name: 'Мадлер из бука', description: 'Для мяты, цитрусовых и ягод.', category: 'Инструменты', price: 2900, art: 'muddler' },
  { id: 'pourers', name: 'Гейзеры, 6 штук', description: 'Ровная струя из бутылки без капель.', category: 'Инструменты', price: 2700, art: 'pourer' },
  { id: 'bar-mat', name: 'Барный коврик 45×30 см', description: 'Резина с шипами: стойка остаётся сухой.', category: 'Инструменты', price: 4500, art: 'mat' },
  { id: 'rocks-glasses', name: 'Бокалы «Рокс», 6 штук', description: 'Толстое дно, 300 мл. Для олд фэшн и виски.', category: 'Бокалы', price: 12900, art: 'rocks' },
  { id: 'coupe-glasses', name: 'Креманки «Купе», 4 штуки', description: 'Тонкая ножка, 220 мл. Для сауэров и дайкири.', category: 'Бокалы', price: 14500, art: 'coupe' },
  { id: 'starter-set', name: 'Набор новичка', description: 'Шейкер «Коблер», джиггер, ложка и мадлер.', category: 'Наборы', price: 15900, art: 'set' },
  { id: 'pro-set', name: 'Набор бармена', description: '«Бостон», джиггер, стрейнер, ложка, гейзеры и коврик.', category: 'Наборы', price: 26900, art: 'set' },
]

export const productsById = new Map(products.map((product) => [product.id, product]))

const priceFormat = new Intl.NumberFormat('ru-RU')

export function formatPrice(value: number): string {
  return `${priceFormat.format(value)} ₸`
}
