// Фото, заменённые через «Фотостудию»: id товара → номер версии. Спрашиваем один раз за загрузку страницы.
import { useSyncExternalStore } from 'react'

type Replaced = Partial<Record<string, number>>

let replaced: Replaced = {}
let requested = false
const listeners = new Set<() => void>()

function load() {
  requested = true
  fetch('/api/photos')
    .then((response) => (response.ok ? (response.json() as Promise<Replaced>) : {}))
    .then((data) => {
      replaced = data
      listeners.forEach((notify) => notify())
    })
    // без ответа сайт показывает исходные фото
    .catch(() => {})
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!requested) load()
  return () => listeners.delete(listener)
}

export const useSitePhotos = () => useSyncExternalStore(subscribe, () => replaced)
