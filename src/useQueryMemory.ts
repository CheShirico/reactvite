import { useCallback, useState } from 'react'
import { readMemory, remember, type Exchange, type MemoryEntry } from '../shared/memory.ts'

const KEY = 'old-bricks-consultant-memory'

function load(): MemoryEntry[] {
  try {
    return readMemory(JSON.parse(localStorage.getItem(KEY) ?? '[]'))
  } catch {
    return []
  }
}

function save(entries: MemoryEntry[]) {
  try {
    if (entries.length === 0) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify(entries))
  } catch {
    // хранилище недоступно (приватный режим) или заполнено: память живёт до перезагрузки страницы
  }
}

/** Память консультанта в браузере: что покупатель уже спрашивал. Правила — в shared/memory.ts. */
export function useQueryMemory() {
  const [entries, setEntries] = useState(load)

  const add = useCallback((exchange: Exchange) => {
    setEntries((current) => {
      const next = remember(current, exchange)
      if (next !== current) save(next)
      return next
    })
  }, [])

  const clear = useCallback(() => {
    save([])
    setEntries([])
  }, [])

  return { entries, add, clear }
}
