export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Запрос к Worker студии. Объект уходит как JSON, FormData — как есть. */
export async function api<T>(path: string, method = 'GET', body?: FormData | object): Promise<T> {
  const isForm = body instanceof FormData
  const response = await fetch(`/api/studio${path}`, {
    method,
    headers: body && !isForm ? { 'content-type': 'application/json' } : undefined,
    body: isForm ? body : body && JSON.stringify(body),
  })
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null
  if (!response.ok || data === null) throw new ApiError(response.status, data?.error ?? 'Сервер не ответил, попробуйте ещё раз')
  return data
}

/** Уменьшает картинку, чтобы она вписалась в квадрат со стороной size. */
export async function resize(url: string, size: number, type: 'image/png' | 'image/webp'): Promise<Blob> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Не удалось загрузить фото')
  const bitmap = await createImageBitmap(await response.blob())

  const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const encode = (mime: string) =>
    new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Не удалось обработать фото'))), mime, 0.88))
  const blob = await encode(type)
  // Safari не умеет сохранять WebP и молча отдаёт тяжёлый PNG
  return type === 'image/webp' && blob.type !== type ? encode('image/jpeg') : blob
}
