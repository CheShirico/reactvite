// Фото из бара (own) и иллюстративные из открытых источников (photo).
// В public/products/ лежат квадратные WebP трёх размеров, оригиналы — в photos-original/.
// Лицензии требуют указывать автора: список выводится внизу сайта.
// Для товара без записи здесь показывается рисунок (ProductArt).

export interface Photo {
  src: string
  srcSet: string
  /** Автор и лицензия — только у чужих снимков. */
  credit?: { author: string; license: string; licenseUrl: string; source: string }
}

const widths = [360, 540, 640]

/** Ширина фото в сетке каталога. */
export const cardSizes = '(min-width: 1152px) 264px, (min-width: 1024px) calc(25vw - 24px), (min-width: 640px) calc(33.3vw - 27px), calc(50vw - 20px)'

/** Снимок, сделанный в баре: указывать автора не нужно. */
function own(file: string): Photo {
  return {
    src: `/products/${file}-360.webp`,
    srcSet: widths.map((width) => `/products/${file}-${width}.webp ${width}w`).join(', '),
  }
}

function photo(id: string, author: string, license: 'BY 2.0' | 'BY 4.0' | 'BY-SA 2.0' | 'BY-SA 3.0' | 'BY-SA 4.0', source: string): Photo {
  const [kind, version] = license.split(' ')
  return {
    ...own(id),
    credit: { author, license: `CC ${license}`, licenseUrl: `https://creativecommons.org/licenses/${kind.toLowerCase()}/${version}/`, source },
  }
}

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`
const flickr = (path: string) => `https://www.flickr.com/photos/${path}`

export const photos: Partial<Record<string, Photo>> = {
  'rocks-glasses': own('rocks-glasses-bar'),
  'irish-glass': own('irish-glass'),
  'shot-glass': own('shot-glass'),
  'rocks-ribbed': own('rocks-ribbed'),
  'rocks-faceted': own('rocks-faceted'),
  'bar-spoon-drop': own('bar-spoon-drop'),
  'cobbler-shaker': own('cobbler-shaker-bar'),
  'boston-shaker': own('boston-shaker-bar'),
  jigger: own('jigger-bar'),
  'bar-spoon': own('bar-spoon-bar'),
  strainer: own('strainer-bar'),
  'ice-tongs': own('ice-tongs'),
  'champagne-stopper': own('champagne-stopper'),
  'wine-glass': own('wine-glass'),
  'whisky-glass': own('whisky-glass'),
  'beer-glass': own('beer-glass'),
  'pint-glass': own('pint-glass'),
  tumbler: own('tumbler'),
  'faceted-glass': own('faceted-glass'),
  'coffee-scale': own('coffee-scale'),
  'glass-jug': own('glass-jug'),
  carafe: own('carafe'),
  'ice-bucket': own('ice-bucket'),
  'bar-caddy': own('bar-caddy'),
  'cutlery-set': own('cutlery-set'),
  muddler: own('muddler-steel'),
  'bar-mat': own('bar-mat'),
  corkscrew: own('corkscrew-open'),
  beaker: own('beaker'),
  'cutting-board': own('cutting-board'),
  'condiment-box': own('condiment-box'),
  highball: own('highball'),
  'cup-tall': own('cup-tall'),
  'cup-wide': own('cup-wide'),
  teapot: own('teapot'),
  'pitcher-scale': own('pitcher-scale'),
  'pitcher-large': own('pitcher-large'),
  'pitcher-small': own('pitcher-small'),
  sprinkler: own('sprinkler'),
  'swing-bottle': own('swing-bottle'),
  'spice-set': own('spice-set'),
  'cutlery-pouch': own('cutlery-pouch'),
  'reserved-sign': own('reserved-sign'),
  ashtray: own('ashtray'),
  pourers: photo('pourers', 'Average Jane', 'BY 2.0', flickr('64401168@N00/7624397548')),
  'coupe-glasses': photo('coupe-glasses', 'Kent Wang', 'BY-SA 2.0', flickr('27454212@N00/12675454315')),
  'starter-set': photo('starter-set', 'リトルデビル', 'BY-SA 3.0', commons('Cocktail_shaker_set.JPG')),
  'pro-set': photo('pro-set', 'insidious_plots', 'BY 2.0', flickr('70928775@N00/21820672255')),
}
