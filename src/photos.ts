// Иллюстративные фото из открытых источников, в public/products/ лежат
// квадратные WebP трёх размеров (оригиналы — в photos-original/).
// Лицензии требуют указывать автора: список выводится внизу сайта.
// Для товара без записи здесь показывается рисунок (ProductArt).

export interface Photo {
  src: string
  author: string
  license: string
  licenseUrl: string
  source: string
  srcSet: string
}

const widths = [360, 540, 640]

/** Ширина фото в сетке каталога. */
export const cardSizes = '(min-width: 1152px) 264px, (min-width: 1024px) calc(25vw - 24px), (min-width: 640px) calc(33.3vw - 27px), calc(50vw - 20px)'

function photo(id: string, author: string, license: 'BY 2.0' | 'BY 4.0' | 'BY-SA 2.0' | 'BY-SA 3.0' | 'BY-SA 4.0', source: string): Photo {
  const [kind, version] = license.split(' ')
  return {
    src: `/products/${id}-360.webp`,
    srcSet: widths.map((width) => `/products/${id}-${width}.webp ${width}w`).join(', '),
    author,
    license: `CC ${license}`,
    licenseUrl: `https://creativecommons.org/licenses/${kind.toLowerCase()}/${version}/`,
    source,
  }
}

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`
const flickr = (path: string) => `https://www.flickr.com/photos/${path}`

export const photos: Partial<Record<string, Photo>> = {
  'cobbler-shaker': photo('cobbler-shaker', 'Clément Bucco-Lechat', 'BY-SA 3.0', commons('Shaker_-_2.jpg')),
  'boston-shaker': photo('boston-shaker', 'SKopp', 'BY 4.0', commons('Cocktail_shaker,_open.jpg')),
  jigger: photo('jigger', 'Didriks', 'BY 2.0', flickr('49889671@N03/6263369769')),
  'bar-spoon': photo('bar-spoon', 'Jan Lehnen', 'BY-SA 4.0', commons('Bartool12.jpg')),
  muddler: photo('muddler', 'Didriks', 'BY 2.0', flickr('49889671@N03/6332182268')),
  pourers: photo('pourers', 'Average Jane', 'BY 2.0', flickr('64401168@N00/7624397548')),
  strainer: photo('strainer', 'Melikamp', 'BY-SA 3.0', commons('Cocktail-strainer.jpg')),
  'rocks-glasses': photo('rocks-glasses', 'Michelle Lai Lai', 'BY-SA 2.0', flickr('72347050@N04/20228923428')),
  'coupe-glasses': photo('coupe-glasses', 'Kent Wang', 'BY-SA 2.0', flickr('27454212@N00/12675454315')),
  'starter-set': photo('starter-set', 'リトルデビル', 'BY-SA 3.0', commons('Cocktail_shaker_set.JPG')),
  'pro-set': photo('pro-set', 'insidious_plots', 'BY 2.0', flickr('70928775@N00/21820672255')),
}
