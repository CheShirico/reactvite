// Каталог общий для сайта и Worker: цены в заказе считает сервер по этому списку.
// Товары и цены примерные — замените на свои.

export const categories = ['Шейкеры', 'Инструменты', 'Бокалы', 'Чай и кофе', 'Сервировка', 'Наборы'] as const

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
  /** Рисунок на случай, если у товара нет фото. */
  art?: ArtKind
}

export const products: Product[] = [
  { id: 'cobbler-shaker', name: 'Шейкер «Коблер», 500 мл', description: 'Нержавеющая сталь, встроенное ситечко. Для дома и первых коктейлей.', category: 'Шейкеры', price: 8900, art: 'cobbler' },
  { id: 'boston-shaker', name: 'Шейкер «Бостон»', description: 'Два стальных стакана 830 и 530 мл с утяжелённым дном.', category: 'Шейкеры', price: 11500, art: 'boston' },
  { id: 'jigger', name: 'Джиггер 30/60 мл', description: 'Двусторонний мерный стаканчик с рисками внутри.', category: 'Инструменты', price: 3200, art: 'jigger' },
  { id: 'bar-spoon', name: 'Барная ложка, 40 см', description: 'Витая ручка для размешивания и диск на конце для слоёв.', category: 'Инструменты', price: 2400, art: 'spoon' },
  { id: 'bar-spoon-drop', name: 'Барная ложка с каплей на конце', description: 'Длинная витая ручка с каплевидным наконечником.', category: 'Инструменты', price: 2600 },
  { id: 'strainer', name: 'Стрейнер Хоторна', description: 'Пружина плотно прилегает к шейкеру и держит лёд.', category: 'Инструменты', price: 3900, art: 'strainer' },
  { id: 'muddler', name: 'Мадлер из нержавеющей стали', description: 'Стальной корпус и тёмная насадка с зубцами. Для мяты, цитрусовых и ягод.', category: 'Инструменты', price: 2900, art: 'muddler' },
  { id: 'pourers', name: 'Гейзеры, 6 штук', description: 'Ровная струя из бутылки без капель.', category: 'Инструменты', price: 2700, art: 'pourer' },
  { id: 'bar-mat', name: 'Барный коврик 45×30 см', description: 'Мягкий коврик с шипами и бортиком: стойка остаётся сухой.', category: 'Инструменты', price: 4500, art: 'mat' },
  { id: 'corkscrew', name: 'Нож сомелье', description: 'Штопор, двухступенчатый рычаг-открывалка и ножик для фольги.', category: 'Инструменты', price: 2500 },
  { id: 'beaker', name: 'Мерный стакан, 250 мл', description: 'Боросиликатное стекло 3.3, белая шкала и носик.', category: 'Инструменты', price: 2200 },
  { id: 'cutting-board', name: 'Разделочная доска с ручкой', description: 'Тёмная доска со светлой крошкой и прорезью для руки. Для цитрусов и украшений.', category: 'Инструменты', price: 4200 },
  { id: 'condiment-box', name: 'Контейнер для специй, 6 отделений', description: 'Чёрный корпус, шесть съёмных белых ёмкостей и прозрачная крышка.', category: 'Инструменты', price: 9500 },
  { id: 'ice-tongs', name: 'Щипцы для льда', description: 'Стальные щипцы с зубчиками на концах.', category: 'Инструменты', price: 900 },
  { id: 'champagne-stopper', name: 'Стоппер для шампанского', description: 'Стальной зажим с уплотнителем: игристое не выдыхается.', category: 'Инструменты', price: 1200 },
  { id: 'rocks-glasses', name: 'Бокалы «Рокс», 6 штук', description: 'Толстое дно, 300 мл. Для олд фэшн и виски.', category: 'Бокалы', price: 12900, art: 'rocks' },
  { id: 'rocks-faceted', name: 'Стакан «Рокс» гранёный', description: 'Восьмиугольное дно и рельефные грани, в пару к высокому гранёному.', category: 'Бокалы', price: 1300 },
  { id: 'rocks-ribbed', name: 'Стакан «Рокс» рифлёный', description: 'Вертикальные грани и узор из ромбов у дна.', category: 'Бокалы', price: 1400 },
  { id: 'shot-glass', name: 'Стопка для шотов', description: 'Расширяется кверху, толстое дно.', category: 'Бокалы', price: 600 },
  { id: 'irish-glass', name: 'Бокал для айриш-кофе', description: 'Стекло на ножке с ручкой для кофе по-ирландски и горячих напитков.', category: 'Бокалы', price: 1700 },
  { id: 'coupe-glasses', name: 'Креманки «Купе», 4 штуки', description: 'Тонкая ножка, 220 мл. Для сауэров и дайкири.', category: 'Бокалы', price: 14500, art: 'coupe' },
  { id: 'highball', name: 'Бокал «Хайбол»', description: 'Высокий прямой бокал с толстым дном для лонг-дринков.', category: 'Бокалы', price: 1200 },
  { id: 'wine-glass', name: 'Бокал для вина', description: 'Высокая ножка и широкая чаша.', category: 'Бокалы', price: 1500 },
  { id: 'whisky-glass', name: 'Бокал для дегустации виски', description: 'Форма «тюльпан» на толстом основании собирает аромат.', category: 'Бокалы', price: 1800 },
  { id: 'beer-glass', name: 'Бокал для пива на ножке', description: 'Вытянутый бокал на короткой ножке.', category: 'Бокалы', price: 1400 },
  { id: 'pint-glass', name: 'Бокал «Пинта»', description: 'Расширение у верха: удобно держать и не скользит в руке.', category: 'Бокалы', price: 1100 },
  { id: 'tumbler', name: 'Стакан высокий с округлым дном', description: 'Прозрачное стекло для воды, соков и лонг-дринков.', category: 'Бокалы', price: 900 },
  { id: 'faceted-glass', name: 'Стакан высокий гранёный', description: 'Стекло с рельефными гранями и восьмиугольным дном.', category: 'Бокалы', price: 1300 },
  { id: 'coffee-scale', name: 'Весы с таймером для кофе', description: 'Взвешивание с тарой и таймер, рифлёная накладка на платформе.', category: 'Чай и кофе', price: 8900 },
  { id: 'cup-tall', name: 'Чашка с блюдцем, высокая', description: 'Керамика: тёмная глазурь с крапинками и светлая кайма.', category: 'Чай и кофе', price: 3900 },
  { id: 'cup-wide', name: 'Чашка с блюдцем, широкая', description: 'Керамика: тёмная глазурь с крапинками и широкая светлая кайма.', category: 'Чай и кофе', price: 3500 },
  { id: 'teapot', name: 'Стеклянный чайник с деревянной крышкой', description: 'Прозрачное стекло: видно, как заваривается чай.', category: 'Чай и кофе', price: 6500 },
  { id: 'pitcher-scale', name: 'Питчер с мерной шкалой', description: 'Стальной молочник с отметками в миллилитрах и носиком.', category: 'Чай и кофе', price: 4900 },
  { id: 'pitcher-large', name: 'Питчер для молока, большой', description: 'Стальной молочник с носиком и прямоугольной ручкой.', category: 'Чай и кофе', price: 4200 },
  { id: 'pitcher-small', name: 'Питчер для молока, малый', description: 'Компактный стальной молочник для одной-двух порций.', category: 'Чай и кофе', price: 3200 },
  { id: 'sprinkler', name: 'Сито-дозатор для какао и корицы', description: 'Стальная баночка с мелкой сеткой для посыпки напитков.', category: 'Чай и кофе', price: 1900 },
  { id: 'swing-bottle', name: 'Бутылка с бугельной пробкой', description: 'Фактурное стекло и пробка с зажимом. Для воды, лимонада и настоек.', category: 'Сервировка', price: 2900 },
  { id: 'spice-set', name: 'Настольный набор для специй', description: 'Деревянная подставка с двумя стальными баночками и местом для салфеток.', category: 'Сервировка', price: 5900 },
  { id: 'cutlery-pouch', name: 'Куверт для приборов', description: 'Плотная тёмно-зелёная ткань с кармашками.', category: 'Сервировка', price: 900 },
  { id: 'reserved-sign', name: 'Табличка «Reserved»', description: 'Металлическая табличка золотистого цвета для брони стола.', category: 'Сервировка', price: 1500 },
  { id: 'ashtray', name: 'Пепельница стеклянная', description: 'Толстое прозрачное стекло, четыре выемки.', category: 'Сервировка', price: 1100 },
  { id: 'glass-jug', name: 'Кувшин стеклянный', description: 'С ручкой и носиком, который удерживает лёд.', category: 'Сервировка', price: 3200 },
  { id: 'carafe', name: 'Графин «LOVE»', description: 'Стеклянный графин с рельефной надписью для воды и вина.', category: 'Сервировка', price: 1600 },
  { id: 'ice-bucket', name: 'Ведёрко для льда', description: 'Стальное ведёрко с ручкой-дужкой.', category: 'Сервировка', price: 3500 },
  { id: 'bar-caddy', name: 'Барный органайзер', description: 'Чёрный корпус с отделениями для салфеток, трубочек и размешивателей. Расходники в комплект не входят.', category: 'Сервировка', price: 5500 },
  { id: 'cutlery-set', name: 'Нож, вилка и ложка', description: 'Стальные приборы с фактурными ручками, комплект на одну персону.', category: 'Сервировка', price: 2400 },
  { id: 'starter-set', name: 'Набор новичка', description: 'Шейкер «Коблер», джиггер, ложка и мадлер.', category: 'Наборы', price: 15900, art: 'set' },
  { id: 'pro-set', name: 'Набор бармена', description: '«Бостон», джиггер, стрейнер, ложка, гейзеры и коврик.', category: 'Наборы', price: 26900, art: 'set' },
]

export const productsById = new Map(products.map((product) => [product.id, product]))

const priceFormat = new Intl.NumberFormat('ru-RU')

export function formatPrice(value: number): string {
  return `${priceFormat.format(value)} ₸`
}
