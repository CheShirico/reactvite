import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { BotIcon, CircleAlertIcon, LoaderCircleIcon, RotateCcwIcon, XIcon } from 'lucide-react'
import { useCallback, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  CONSULTANT_TIMEOUT_MESSAGE,
  CONSULTANT_TIMEOUT_MS,
  MAX_QUESTION_LENGTH,
  type ConsultantReply,
  type ToolCallLog,
} from '../shared/search.ts'
import { CHAT_MEMORY, chatHistory, DRAFT_NOTES, type ChatMessage } from '../shared/chat.ts'
import { buildDraft, type OrderDraft } from '../shared/order.ts'
import { hasWishes, NO_WISHES, updateWishes, WISH_NOTE, wishesText, type Wishes } from '../shared/wishes.ts'
import { availableItems, type MemoryEntry } from '../shared/memory.ts'
import { DraftCard, type DraftStage } from './DraftCard.tsx'
import { funnelSession, track } from './funnel.ts'
import { QueryHints } from './QueryHints.tsx'
import type { useCart } from './useCart.ts'
import { useMediaQuery } from './useMediaQuery.ts'
import { useQueryMemory } from './useQueryMemory.ts'

interface Props {
  className: string
  cart: ReturnType<typeof useCart>
  /** Открыть корзину, когда итоговый заказ переложен в неё. */
  onCheckout: () => void
}

/** Журнал вызовов функций под ответом: что попросила модель и что сделал код. */
function Journal({ calls, open }: { calls: ToolCallLog[]; open: boolean }) {
  return (
    <details open={open} className="mt-1 text-xs text-muted-foreground">
      <summary className="cursor-pointer font-medium">Журнал</summary>
      {calls.length === 0 ? (
        <p className="mt-1">без функции</p>
      ) : (
        <ol className="mt-1 flex flex-col gap-2">
          {calls.map((call, index) => (
            <li key={index}>
              <code className="break-all">
                {call.name}({JSON.stringify(call.args)})
              </code>
              <br />
              {call.count !== undefined && `товаров: ${call.count}`}
              {call.result !== undefined && `ответ: ${call.result}`}
              {call.forced && <span className="block">вызвал код: в ответе были цены без поиска</span>}
              {call.error && <span className="block text-destructive">{call.error}</span>}
            </li>
          ))}
        </ol>
      )}
    </details>
  )
}

const questionBubble = 'max-w-[85%] self-end rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-base whitespace-pre-wrap text-primary-foreground'

/** Кнопка «Консультант» и панель с перепиской, черновиком заказа и полем вопроса. */
export function Consultant({ className, cart, onCheckout }: Props) {
  const wide = useMediaQuery('(min-width: 640px)')
  const [open, setOpen] = useState(false)
  // переписка, набранный вопрос и черновик остаются, если панель закрыть и открыть снова; после перезагрузки страницы — нет
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [error, setError] = useState('')
  /** Вопрос, на который ждём ответ. */
  const [pending, setPending] = useState('')
  const sending = pending !== ''
  const [draft, setDraft] = useState<OrderDraft | null>(null)
  const [stage, setStage] = useState<DraftStage>('draft')
  // бюджет и повод из всей переписки: модель видит только последние сообщения, и это ей напоминают (shared/wishes.ts)
  const [wishes, setWishes] = useState<Wishes>(NO_WISHES)
  // прошлые вопросы покупателя: только в этом браузере, правила — в shared/memory.ts
  const memory = useQueryMemory()

  const lastQuestion = messages.findLastIndex(({ role }) => role === 'user')
  const lastAnswer = messages.findLastIndex(({ role }) => role === 'assistant')
  // новый вопрос встаёт наверх ленты: ответ читается с начала, черновик — под ним
  const showQuestion = useCallback((element: HTMLElement | null) => element?.scrollIntoView({ block: 'start' }), [])

  /** Действие с черновиком кнопками: видно в переписке, и консультант о нём помнит. */
  function note(text: string) {
    setMessages((list) => (list.length > 0 ? [...list, { role: 'note', text }] : list))
  }

  function restart() {
    setMessages([])
    setDraft(null)
    setStage('draft')
    setError('')
    setWishes(NO_WISHES)
  }

  function forgetWishes() {
    setWishes(NO_WISHES)
    note(WISH_NOTE)
  }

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
    setQuestion('')
    setWishes((known) => updateWishes(known, entry.text))
    setMessages((list) => [
      ...list,
      { role: 'user', text: entry.text },
      {
        role: 'assistant',
        text: 'Черновик собран по вашему прошлому заказу. Проверьте состав и цены, при необходимости измените количество кнопками и нажмите «Собрать заказ».',
        calls: [{ name: 'buildDraft', args: { items: lines }, result: 'названия и цены взяты из каталога' }],
      },
    ])
  }

  function changeQuantity(id: string, quantity: number) {
    const lines = (draft?.items ?? [])
      .map((item) => ({ id: item.id, quantity: item.id === id ? quantity : item.quantity }))
      .filter((line) => line.quantity > 0)
    const result = buildDraft(lines)
    // пустой список: убрали последний товар, карточка исчезает; сумму сверх лимита кнопка «+» не пропустит
    if (lines.length === 0) {
      setDraft(null)
      note(DRAFT_NOTES.emptied)
    } else if (result.ok) setDraft(result.draft)
  }

  function changeStage(next: DraftStage) {
    setStage(next)
    if (next === 'final') track('assemble')
    // без пометки консультант вернул бы отменённые товары в следующий черновик
    if (next === 'cancelled') note(DRAFT_NOTES.cancelled)
  }

  /** Покупатель подтвердил итоговый заказ: товары добавляются к корзине, имя и телефон он вводит там. */
  function checkout() {
    track('to_cart')
    for (const item of draft?.items ?? []) cart.setQuantity(item.id, cart.quantityOf(item.id) + item.quantity)
    setDraft(null)
    note(DRAFT_NOTES.moved)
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

    setPending(text)
    setError('')
    setQuestion('')
    // если ответа нет, вопрос возвращается в поле, если там ещё не набрали новый
    const fail = (message: string) => {
      setError(message)
      setQuestion((typed) => typed || text)
    }
    try {
      const response = await fetch('/api/consultant', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          question: text,
          drafts: true,
          session: funnelSession(),
          history: chatHistory(messages),
          wishes,
          draft: current?.items.map(({ id, quantity }) => ({ id, quantity })),
        }),
        // запас сверх срока сервера: сработает, только если зависла сама связь
        signal: AbortSignal.timeout(CONSULTANT_TIMEOUT_MS + 5_000),
      })
      const data: Partial<ConsultantReply> & { error?: string } = await response.json()
      if (!response.ok || data.answer === undefined) fail(data.error ?? 'Не удалось получить ответ')
      else {
        const answer = data.answer
        const calls = data.calls ?? []
        setWishes((known) => updateWishes(known, text))
        setMessages((list) => [...list, { role: 'user', text }, { role: 'assistant', text: answer, calls }])
        memory.add({ question: text, answer, calls, draft: data.draft })
        if (data.draft) {
          setDraft(data.draft)
          setStage('draft')
        }
      }
    } catch (cause) {
      const late = cause instanceof Error && cause.name === 'TimeoutError'
      fail(late ? CONSULTANT_TIMEOUT_MESSAGE : 'Нет связи с сервером, попробуйте ещё раз')
    } finally {
      setPending('')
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
        className="gap-0 data-[side=bottom]:max-h-[92dvh] data-[side=bottom]:rounded-t-2xl data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <SheetHeader className="shrink-0 flex-row items-center justify-between gap-2 border-b">
          <SheetTitle className="text-lg">Консультант</SheetTitle>
          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <Button variant="ghost" size="sm" onClick={restart} disabled={sending}>
                <RotateCcwIcon data-icon="inline-start" />
                Начать заново
              </Button>
            )}
            <SheetClose asChild>
              <Button variant="ghost" size="icon-lg" aria-label="Закрыть консультанта">
                <XIcon />
              </Button>
            </SheetClose>
          </div>
        </SheetHeader>

        <div className="min-h-0 flex-auto overflow-y-auto">
          <div className="flex flex-col gap-3 px-4 py-3">
            {!question.trim() && (
              <QueryHints entries={memory.entries} typed="" disabled={sending} onPick={pickQuestion} onDraft={draftFromMemory} onClear={memory.clear} />
            )}
            <div role="log" aria-label="Переписка с консультантом" className="flex flex-col gap-3 empty:hidden">
              {messages.map((message, index) =>
                message.role === 'user' ? (
                  <p key={index} ref={!sending && index === lastQuestion ? showQuestion : undefined} className={questionBubble}>
                    {message.text}
                  </p>
                ) : message.role === 'note' ? (
                  <p key={index} className="self-center text-center text-xs text-muted-foreground">
                    {message.text}
                  </p>
                ) : (
                  <div key={index} className="max-w-full self-start rounded-2xl rounded-bl-sm bg-muted px-3 py-2">
                    <p className="text-base whitespace-pre-wrap">{message.text}</p>
                    <Journal calls={message.calls ?? []} open={index === lastAnswer} />
                  </div>
                ),
              )}
              {sending && (
                <p key="pending" ref={showQuestion} className={questionBubble}>
                  {pending}
                </p>
              )}
            </div>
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
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 border-t px-4 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))]">
          {error && (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {question.trim() && (
            <div className="max-h-[28dvh] overflow-y-auto empty:hidden">
              <QueryHints entries={memory.entries} typed={question} disabled={sending} onPick={pickQuestion} onDraft={draftFromMemory} onClear={memory.clear} />
            </div>
          )}
          {hasWishes(wishes) && (
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <p>Учитываю: {wishesText(wishes)}</p>
              <Button type="button" variant="outline" size="xs" onClick={forgetWishes} disabled={sending}>
                Не учитывать
              </Button>
            </div>
          )}
          <form className="flex flex-col gap-2" onSubmit={submit}>
            <Label htmlFor="consultant-question" className="sr-only">
              Ваш вопрос
            </Label>
            <Textarea
              id="consultant-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={submitOnEnter}
              maxLength={MAX_QUESTION_LENGTH}
              rows={2}
              className="max-h-32"
              placeholder="Например: что подарить бармену до 5000 ₸?"
            />
            <p className="flex justify-between gap-2 text-xs text-muted-foreground">
              <span>Помню последние {CHAT_MEMORY} сообщений</span>
              <span>
                {question.length} / {MAX_QUESTION_LENGTH}
              </span>
            </p>
            <Button type="submit" size="lg" disabled={sending || !question.trim()}>
              {sending && <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />}
              {sending ? 'Ищем ответ…' : 'Спросить'}
            </Button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  )
}
