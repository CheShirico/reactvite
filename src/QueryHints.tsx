import { Button } from '@/components/ui/button'
import { HistoryIcon, Trash2Icon } from 'lucide-react'
import { productsById } from '../shared/catalog.ts'
import { availableItems, isPopular, popular, similar, type MemoryEntry } from '../shared/memory.ts'

interface Props {
  entries: MemoryEntry[]
  /** Что покупатель печатает сейчас. */
  typed: string
  disabled: boolean
  /** Вставить прошлый вопрос в поле: ответ консультант даст заново, с актуальными ценами. */
  onPick: (text: string) => void
  /** Собрать черновик по составу из памяти. */
  onDraft: (entry: MemoryEntry) => void
  onClear: () => void
}

/** Подсказки под полем вопроса: похожие прошлые вопросы, а для самых частых ещё и готовый черновик заказа. */
export function QueryHints({ entries, typed, disabled, onPick, onDraft, onClear }: Props) {
  const searching = typed.trim().length > 0
  const shown = searching ? similar(entries, typed) : popular(entries)
  if (shown.length === 0) return null

  return (
    <section aria-label="Прошлые вопросы" className="flex flex-col gap-2 rounded-lg border bg-muted/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-medium">
          <HistoryIcon className="size-4" aria-hidden />
          {searching ? 'Вы уже спрашивали' : 'Вы часто спрашивали'}
        </h3>
        <Button variant="ghost" size="xs" onClick={onClear} disabled={disabled}>
          <Trash2Icon data-icon="inline-start" />
          Забыть всё
        </Button>
      </div>
      <ul className="flex flex-col divide-y">
        {shown.map((entry) => {
          const draftItems = isPopular(entry) ? availableItems(entry.items) : []
          return (
            <li key={entry.text} className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0">
              <button
                type="button"
                onClick={() => onPick(entry.text)}
                className="rounded-sm text-left text-sm font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {entry.text}
              </button>
              {entry.answer && <p className="text-xs text-muted-foreground">Раньше: {entry.answer}</p>}
              {draftItems.length > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 text-xs text-muted-foreground">
                    Черновик: {draftItems.map(({ id, quantity }) => `${productsById.get(id)?.name} × ${quantity}`).join('; ')}
                  </p>
                  <Button size="sm" variant="outline" className="shrink-0" onClick={() => onDraft(entry)} disabled={disabled}>
                    Собрать черновик
                  </Button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-muted-foreground">Память хранится только в этом браузере. Цены консультант называет заново, из каталога.</p>
    </section>
  )
}
