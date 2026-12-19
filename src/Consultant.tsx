import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { BotIcon, CircleAlertIcon, LoaderCircleIcon, XIcon } from 'lucide-react'
import { useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  CONSULTANT_TIMEOUT_MESSAGE,
  CONSULTANT_TIMEOUT_MS,
  MAX_QUESTION_LENGTH,
  type ChatTurn,
  type ConsultantReply,
} from '../shared/search.ts'
import { buildDraft, type OrderDraft } from '../shared/order.ts'
import { availableItems, type MemoryEntry } from '../shared/memory.ts'
import { DraftCard, type DraftStage } from './DraftCard.tsx'
import { funnelSession, track } from './funnel.ts'
import { QueryHints } from './QueryHints.tsx'
import type { useCart } from './useCart.ts'
import { useMediaQuery } from './useMediaQuery.ts'
import { useQueryMemory } from './useQueryMemory.ts'

/** Сколько последних реплик и какой длины уходит с вопросом, чтобы консультант понимал «добавь ещё один». */
const HISTORY_TURNS = 6
const HISTORY_TURN_LENGTH = 1000

interface Props {
  className: string
  cart: ReturnType<typeof useCart>
  /** Открыть корзину, когда итоговый заказ переложен в неё. */
  onCheckout: () => void
}

/** Кнопка «Консультант» и панель с вопросом, ответом, черновиком заказа и журналом вызовов функции. */
export function Consultant({ className, cart, onCheckout }: Props) {
  const wide = useMediaQuery('(min-width: 640px)')
  const [open, setOpen] = useState(false)
  // вопрос, последний ответ и черновик остаются, если панель закрыть и открыть снова
  const [question, setQuestion] = useState('')
  const [reply, setReply] = useState<ConsultantReply | null>(null)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [draft, setDraft] = useState<OrderDraft | null>(null)
  const [stage, setStage] = useState<DraftStage>('draft')
  const [history, setHistory] = useState<ChatTurn[]>([])
  // прошлые вопросы покупателя: только в этом браузере, правила — в shared/memory.ts
  const memory = useQueryMemory()

  /** Прошлый вопрос попадает в поле, а ответ консультант даёт заново: цены он берёт из каталога, не из памяти. */
  function pickQuestion(text: string) {
    setQuestion(text)
    document.getElementById('consultant-question')?.focus()
  }

  /**
   * Черновик по составу из памяти. Запоминаются только id и количество, названия и цены buildDraft берёт из каталога.
   * Это лишь черновик: заказ появится после «Собрать заказ» и «Подтвердить».
   */
  function draftFromMemory(entry: MemoryEntry) {
    const lines = availableItems(entry.items)
    const result = buildDraft(lines)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError('')
    setDraft(result.draft)
    setStage('draft')
    setHistory([])
    setQuestion('')
    setReply({
      answer: 'Черновик собран по вашему прошлому заказу. Проверьте состав и цены, при необходимости измените количество кнопками и нажмите «Собрать заказ».',
      calls: [{ name: 'buildDraft', args: { items: lines }, result: 'названия и цены взяты из каталога' }],
    })
  }

  function changeQuantity(id: string, quantity: number) {
    const lines = (draft?.items ?? [])
      .map((item) => ({ id: item.id, quantity: item.id === id ? quantity : item.quantity }))
      .filter((line) => line.quantity > 0)
    const result = buildDraft(lines)
    // пустой список: убрали последний товар, карточка исчезает; сумму сверх лимита кнопка «+» не пропустит
    if (lines.length === 0) setDraft(null)
    else if (result.ok) setDraft(result.draft)
    // в прошлых репликах остались прежние количества
    setHistory([])
  }

  function changeStage(next: DraftStage) {
    setStage(next)
    if (next === 'final') track('assemble')
    // после отмены консультант не должен вспоминать отменённый состав
    if (next === 'cancelled') setHistory([])
  }

  /** Покупатель подтвердил итоговый заказ: товары добавляются к корзине, имя и телефон он вводит там. */
  function checkout() {
    track('to_cart')
    for (const item of draft?.items ?? []) cart.setQuantity(item.id, cart.quantityOf(item.id) + item.quantity)
    setDraft(null)
    setReply(null)
    setHistory([])
    setQuestion('')
    setOpen(false)
    onCheckout()
  }

  async function ask() {
    const text = question.trim()
    if (!text || sending) return

    const current = stage === 'cancelled' ? null : draft
    setDraft(current)
    if (!current) setStage('draft')

    setSending(true)
    setError('')
    setReply(null)
    try {
      const response = await fetch('/api/consultant', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          question: text,
          drafts: true,
          session: funnelSession(),
          history,
          draft: current?.items.map(({ id, quantity }) => ({ id, quantity })),
        }),
        // запас сверх срока сервера: сработает, только если зависла сама связь
        signal: AbortSignal.timeout(CONSULTANT_TIMEOUT_MS + 5_000),
      })
      const data: Partial<ConsultantReply> & { error?: string } = await response.json()
      if (!response.ok || data.answer === undefined) setError(data.error ?? 'Не удалось получить ответ')
      else {
        const calls = data.calls ?? []
        setReply({ answer: data.answer, calls })
        memory.add({ question: text, answer: data.answer, calls, draft: data.draft })
        if (data.draft) {
          setDraft(data.draft)
          setStage('draft')
        }
        const turns: ChatTurn[] = [
          { role: 'user', content: text },
          { role: 'assistant', content: data.answer.slice(0, HISTORY_TURN_LENGTH) },
        ]
        // Обновлённый черновик помнит всё сам, а числа из старых реплик сбивают модель: она возвращает прежнее количество.
        // Реплики нужны, только пока консультант о чём-то спрашивает.
        const settled = data.draft !== undefined && !data.answer.includes('?')
        setHistory(settled ? [] : [...history, ...turns].slice(-HISTORY_TURNS))
        setQuestion('')
      }
    } catch (cause) {
      const late = cause instanceof Error && cause.name === 'TimeoutError'
      setError(late ? CONSULTANT_TIMEOUT_MESSAGE : 'Нет связи с сервером, попробуйте ещё раз')
    } finally {
      setSending(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void ask()
  }

  function submitOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    void ask()
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button size="lg" className={`fixed right-4 z-30 rounded-full px-4 shadow-lg ${className}`}>
          <BotIcon data-icon="inline-start" />
          Консультант
        </Button>
      </SheetTrigger>
      <SheetContent
        side={wide ? 'right' : 'bottom'}
        showCloseButton={false}
        aria-describedby={undefined}
        // на компьютере сразу можно печатать; на телефоне клавиатура не должна закрывать панель сама
        onOpenAutoFocus={(event) => {
          if (!wide) return
          event.preventDefault()
          document.getElementById('consultant-question')?.focus()
        }}
        className="gap-0 overflow-y-auto data-[side=bottom]:max-h-[92dvh] data-[side=bottom]:rounded-t-2xl data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <SheetHeader className="sticky top-0 z-10 flex-row items-center justify-between bg-popover">
          <SheetTitle className="text-lg">Консультант</SheetTitle>
          <SheetClose asChild>
            <Button variant="ghost" size="icon-lg" aria-label="Закрыть консультанта">
              <XIcon />
            </Button>
          </SheetClose>
        </SheetHeader>

        <div className="flex flex-col gap-4 px-4 pb-[calc(24px+env(safe-area-inset-bottom))]">
          <form className="flex flex-col gap-2" onSubmit={submit}>
            <Label htmlFor="consultant-question">Ваш вопрос</Label>
            <Textarea
              id="consultant-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={submitOnEnter}
              maxLength={MAX_QUESTION_LENGTH}
              rows={3}
              placeholder="Например: что подарить бармену до 5000 ₸?"
            />
            <p className="text-right text-xs text-muted-foreground">
              {question.length} / {MAX_QUESTION_LENGTH}
            </p>
            <Button type="submit" size="lg" disabled={sending || !question.trim()}>
              {sending && <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />}
              {sending ? 'Ищем ответ…' : 'Спросить'}
            </Button>
          </form>

          <QueryHints
            entries={memory.entries}
            typed={question}
            disabled={sending}
            onPick={pickQuestion}
            onDraft={draftFromMemory}
            onClear={memory.clear}
          />

          {error && (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div aria-live="polite">
            {reply && <p className="text-base whitespace-pre-wrap">{reply.answer}</p>}
            {draft && (
              <DraftCard
                draft={draft}
                stage={stage}
                busy={sending}
                cartCount={cart.count}
                cartTotal={cart.total}
                onQuantity={changeQuantity}
                onStage={changeStage}
                onConfirm={checkout}
              />
            )}
            {reply && (
              <div className="mt-4 border-t pt-3 text-xs text-muted-foreground">
                <h3 className="mb-1 font-medium text-foreground">Журнал</h3>
                {reply.calls.length === 0 ? (
                  <p>без функции</p>
                ) : (
                  <ol className="flex flex-col gap-2">
                    {reply.calls.map((call, index) => (
                      <li key={index}>
                        <code className="break-all">
                          {call.name}({JSON.stringify(call.args)})
                        </code>
                        <br />
                        {call.count !== undefined && `товаров: ${call.count}`}
                        {call.result !== undefined && `ответ: ${call.result}`}
                        {call.error && <span className="block text-destructive">{call.error}</span>}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
