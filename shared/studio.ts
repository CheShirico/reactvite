// «Фотостудия»: общее для страницы и Worker.

export const MAX_PROMPT_LENGTH = 1000
/** Сколько раз «Создать с проверкой» рисует картинку, самое большее. */
export const MAX_ATTEMPTS = 3
/** Модель принимает исходное фото только меньше 512×512. */
export const INPUT_SIZE = 511
/** Сторона создаваемой картинки. */
export const OUTPUT_SIZE = 1024
/** Сторона фото, которое встаёт на сайт: самое крупное из тех, что отдаёт каталог. */
export const SITE_SIZE = 640

export interface PhotoVersion {
  id: number
  promptRu: string
  promptEn: string
  mime: string
  createdAt: string
}

export interface ProductVersions {
  versions: PhotoVersion[]
  /** Какая версия сейчас на сайте; null — исходное фото. */
  onSite: number | null
}

export const versionUrl = (id: number) => `/api/studio/versions/${id}/image`

/** Адрес заменённого фото. Номер версии в адресе не даёт браузеру показать старое из кэша. */
export const sitePhotoUrl = (productId: string, versionId: number) => `/api/photos/${productId}?v=${versionId}`
