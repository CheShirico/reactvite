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
  type ConsultantReply,
} from '../shared/search.ts'
import { DraftCard, type DraftState } from './DraftCard.tsx'
import { useMediaQuery } from './useMediaQuery.ts'

const NEW_DRAFT: DraftState = { status: 'draft', error: '' }

/** Кнопка «Консультант» и панель с вопросом, ответом, черновиком заказа и журналом вызовов функции. */
export function Consultant({ className }: { className: string }) {
  const wide = useMediaQuery('(min-width: 640px)')
  // вопрос и последний ответ остаются, если панель закрыть и открыть снова
  const [question, setQuestion] = useState('')
  const [reply, setReply] = useState<ConsultantReply | null>(null)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  // что стало с черновиком из последнего ответа; живёт здесь, чтобы не пропасть при закрытии панели
  const [draftState, setDraftState] = useState<DraftState>(NEW_DRAFT)
  // пока заказ подтверждается, новый вопрос стёр бы карточку вместе с номером
  const confirming = draftState.status === 'sending'

  async function ask() {
    const text = question.trim()
    if (!text || sending || confirming) return

    setSending(true)
    setError('')
    setReply(null)
    setDraftState(NEW_DRAFT)
    try {
      const response = await fetch('/api/consultant', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question: text, drafts: true }),
        // запас сверх срока сервера: сработает, только если зависла сама связь
        signal: AbortSignal.timeout(CONSULTANT_TIMEOUT_MS + 5_000),
      })
      const data: Partial<ConsultantReply> & { error?: string } = await response.json()
      if (!response.ok || data.answer === undefined) setError(data.error ?? 'Не удалось получить ответ')
      else setReply({ answer: data.answer, calls: data.calls ?? [], draft: data.draft })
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
    <Sheet>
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
            <Button type="submit" size="lg" disabled={sending || confirming || !question.trim()}>
              {sending && <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />}
              {sending ? 'Ищем ответ…' : 'Спросить'}
            </Button>
          </form>

          {error && (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div aria-live="polite">
            {reply && (
              <>
                <p className="text-base whitespace-pre-wrap">{reply.answer}</p>
                {reply.draft && <DraftCard draft={reply.draft} state={draftState} onChange={setDraftState} />}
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
              </>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
