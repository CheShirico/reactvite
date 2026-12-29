import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { DownloadIcon, ListChecksIcon, LoaderCircleIcon, SparklesIcon, Undo2Icon, UploadIcon, WandSparklesIcon } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { categories, products } from '../../shared/catalog.ts'
import type { PhotoCheck } from '../../shared/check.ts'
import { INPUT_SIZE, MAX_ATTEMPTS, MAX_PROMPT_LENGTH, SITE_SIZE, versionUrl, type PhotoVersion, type ProductVersions } from '../../shared/studio.ts'
import { photos } from '../photos.ts'
import { api, ApiError, resize } from './api.ts'

/** Товары без фото (с рисунком) обрабатывать не из чего. */
const withPhoto = products.filter((product) => photos[product.id])

/** Самый крупный из файлов исходного фото. */
const originalUrl = (productId: string) => photos[productId]!.src.replace('-360.webp', `-${SITE_SIZE}.webp`)

const fileName = (productId: string, version: PhotoVersion) => `${productId}-v${version.id}.${version.mime.split('/')[1].replace('jpeg', 'jpg')}`

const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' })
/** D1 хранит время в UTC без пометки пояса. */
const formatDate = (value: string) => dateFormat.format(new Date(`${value.replace(' ', 'T')}Z`))

const message = (cause: unknown) => (cause instanceof Error ? cause.message : 'Не получилось, попробуйте ещё раз')

function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      await api('/login', 'POST', { password })
      onDone()
    } catch (cause) {
      setError(message(cause))
    }
  }

  return (
    <form onSubmit={submit} className="flex max-w-sm flex-col gap-3">
      <Label htmlFor="password">Пароль студии</Label>
      <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit">Войти</Button>
    </form>
  )
}

type Step = 'translating' | 'creating' | 'chain' | null

/** Одна попытка «Создать с проверкой». */
interface Attempt {
  versionId?: number
  checks?: PhotoCheck[]
  /** Строка, дописанная в промпт после этой попытки. */
  added?: string
  error?: string
}

/** Проверка одной версии: идёт, готова или не получилась. */
type Check = 'running' | PhotoCheck[] | { error: string }

function CheckResult({ check }: { check: Check | undefined }) {
  return (
    <div aria-live="polite" className="text-sm empty:hidden">
      {Array.isArray(check) ? (
        <ul className="flex flex-col gap-1 rounded-md bg-muted p-3">
          {check.map((item) => (
            <li key={item.question}>
              {item.question} <strong className={item.yes ? undefined : 'text-destructive'}>{item.yes ? 'Да' : 'Нет'}</strong>
              <span className="block text-muted-foreground">{item.reason}</span>
            </li>
          ))}
        </ul>
      ) : (
        typeof check === 'object' && (
          <p role="alert" className="text-destructive">
            {check.error}
          </p>
        )
      )}
    </div>
  )
}

function Workspace({ onLogout }: { onLogout: () => void }) {
  const [productId, setProductId] = useState(withPhoto[0].id)
  const [prompt, setPrompt] = useState('')
  const [translation, setTranslation] = useState('')
  const [step, setStep] = useState<Step>(null)
  const [saving, setSaving] = useState(false)
  const [data, setData] = useState<ProductVersions | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [checks, setChecks] = useState<Record<number, Check>>({})
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [progress, setProgress] = useState('')
  const busy = step !== null || saving

  const fail = useCallback(
    (cause: unknown) => {
      if (cause instanceof ApiError && cause.status === 401) onLogout()
      else setError(message(cause))
    },
    [onLogout],
  )

  const load = useCallback((id: string) => api<ProductVersions>(`/products/${id}`), [])

  useEffect(() => {
    let current = true
    // ответ про уже не выбранный товар не показываем
    load(productId).then(
      (result) => current && setData(result),
      (cause) => current && fail(cause),
    )
    return () => {
      current = false
    }
  }, [productId, load, fail])

  function choose(id: string) {
    setProductId(id)
    setData(null)
    setTranslation('')
    setAttempts([])
    setProgress('')
    setError('')
    setNotice('')
  }

  /** Очищает прошлый результат и переводит промпт. */
  async function translate(promptRu: string) {
    setError('')
    setNotice('')
    setTranslation('')
    setAttempts([])
    setProgress('')
    const { translation: promptEn } = await api<{ translation: string }>('/translate', 'POST', { prompt: promptRu, productId })
    setTranslation(promptEn)
    return promptEn
  }

  /** Рисует новую версию и возвращает её номер. */
  async function draw(promptRu: string, promptEn: string) {
    const form = new FormData()
    form.append('productId', productId)
    form.append('promptRu', promptRu)
    form.append('promptEn', promptEn)
    form.append('image', await resize(originalUrl(productId), INPUT_SIZE, 'image/png'), 'source.png')
    const { id } = await api<{ id: number }>('/versions', 'POST', form)
    setData(await load(productId))
    return id
  }

  async function ask(versionId: number) {
    const form = new FormData()
    form.append('versionId', String(versionId))
    form.append('image', await resize(originalUrl(productId), SITE_SIZE, 'image/webp'), 'original.webp')
    const { checks: result } = await api<{ checks: PhotoCheck[] }>('/check', 'POST', form)
    setChecks((all) => ({ ...all, [versionId]: result }))
    return result
  }

  async function create(event: FormEvent) {
    event.preventDefault()
    const promptRu = prompt.trim()
    if (!promptRu) return
    try {
      setStep('translating')
      const promptEn = await translate(promptRu)
      setStep('creating')
      await draw(promptRu, promptEn)
    } catch (cause) {
      fail(cause)
    } finally {
      setStep(null)
    }
  }

  /** Рисует, проверяет и дописывает промпт, пока в проверке есть «нет», но не больше MAX_ATTEMPTS раз. */
  async function createChecked() {
    const promptRu = prompt.trim()
    if (!promptRu) return
    const done: Attempt[] = []
    const show = () => setAttempts(done.map((attempt) => ({ ...attempt })))
    try {
      setStep('chain')
      let promptEn = await translate(promptRu)
      for (let number = 1; number <= MAX_ATTEMPTS; number++) {
        const attempt: Attempt = {}
        done.push(attempt)
        setProgress(`Попытка ${number} из ${MAX_ATTEMPTS}: рисую…`)
        show()
        try {
          attempt.versionId = await draw(promptRu, promptEn)
        } catch (cause) {
          // кадр отклонён фильтром модели: следующая попытка нарисует другой
          if (!(cause instanceof ApiError && cause.status === 422)) throw cause
          attempt.error = cause.message
          show()
          continue
        }
        setProgress(`Попытка ${number} из ${MAX_ATTEMPTS}: проверяю…`)
        show()
        attempt.checks = await ask(attempt.versionId)
        show()
        const problems = attempt.checks.filter((item) => !item.yes)
        if (problems.length === 0) {
          setProgress(`Готово: с попытки ${number} на все вопросы «да».`)
          return
        }
        if (number === MAX_ATTEMPTS) break
        setProgress(`Попытка ${number} из ${MAX_ATTEMPTS}: дописываю промпт…`)
        const { line } = await api<{ line: string }>('/fix', 'POST', {
          productId,
          promptRu,
          promptEn,
          problems: problems.map((item) => `${item.question} Нет. ${item.reason}`),
        })
        attempt.added = line
        promptEn = `${promptEn}\n${line}`
        setTranslation(promptEn)
        show()
      }
      setProgress(`Сделано попыток: ${MAX_ATTEMPTS}. Замечания остались, выберите кадр сами.`)
    } catch (cause) {
      setProgress('Цепочка остановлена из-за ошибки.')
      fail(cause)
    } finally {
      setStep(null)
    }
  }

  async function change(action: () => Promise<unknown>, done: string) {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await action()
      setData(await load(productId))
      setNotice(done)
    } catch (cause) {
      fail(cause)
    } finally {
      setSaving(false)
    }
  }

  async function check(version: PhotoVersion) {
    const save = (result: Check) => setChecks((all) => ({ ...all, [version.id]: result }))
    save('running')
    try {
      await ask(version.id)
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onLogout()
      else save({ error: message(cause) })
    }
  }

  const replace = (version: PhotoVersion) =>
    change(async () => {
      const form = new FormData()
      form.append('versionId', String(version.id))
      form.append('image', await resize(versionUrl(version.id), SITE_SIZE, 'image/webp'), 'site.webp')
      await api('/site', 'POST', form)
    }, 'Фото на сайте заменено. Если магазин уже открыт, обновите страницу.')

  const restore = () => change(() => api(`/products/${productId}`, 'DELETE'), 'На сайте снова исходное фото.')

  return (
    <div className="flex flex-col gap-8">
      <form onSubmit={create} className="flex max-w-2xl flex-col gap-3">
        <Label htmlFor="product">Товар</Label>
        <select
          id="product"
          className="h-9 rounded-md border bg-background px-3 text-sm disabled:opacity-50"
          value={productId}
          disabled={busy}
          onChange={(event) => choose(event.target.value)}
        >
          {categories.map((category) => (
            <optgroup key={category} label={category}>
              {withPhoto
                .filter((product) => product.category === category)
                .map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>

        <Label htmlFor="prompt">Промпт</Label>
        <Textarea
          id="prompt"
          rows={3}
          maxLength={MAX_PROMPT_LENGTH}
          placeholder="Например: поставь на тёмную деревянную стойку, мягкий тёплый свет, сам предмет не меняй"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          required
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy || !prompt.trim()}>
            {step === 'translating' || step === 'creating' ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <SparklesIcon data-icon="inline-start" />}
            {step === 'translating' ? 'Перевожу…' : step === 'creating' ? 'Создаю…' : 'Создать'}
          </Button>
          <Button type="button" variant="outline" disabled={busy || !prompt.trim()} onClick={createChecked}>
            {step === 'chain' ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <WandSparklesIcon data-icon="inline-start" />}
            {step === 'chain' ? 'Создаю и проверяю…' : 'Создать с проверкой'}
          </Button>
        </div>

        <div aria-live="polite" className="flex flex-col gap-2 text-sm">
          {translation && (
            <p className="rounded-md bg-muted p-3">
              <span className="text-muted-foreground">Промпт для модели: </span>
              <span className="whitespace-pre-line" lang="en">
                {translation}
              </span>
            </p>
          )}
          {notice && <p>{notice}</p>}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
        </div>
      </form>

      {attempts.length > 0 && (
        <section aria-labelledby="attempts-title" className="flex flex-col gap-3">
          <h2 id="attempts-title" className="text-lg font-semibold">
            Шаги проверки
          </h2>
          <p role="status" className="text-sm">
            {progress}
          </p>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {attempts.map((attempt, index) => (
              <li key={index} className="flex flex-col gap-3 rounded-xl border p-3">
                <h3 className="font-medium">Попытка {index + 1}</h3>
                {attempt.versionId !== undefined && (
                  <img className="aspect-square w-full rounded-lg object-cover" src={versionUrl(attempt.versionId)} alt={`Попытка ${index + 1}`} />
                )}
                <CheckResult check={attempt.error ? { error: attempt.error } : attempt.checks} />
                {attempt.added && (
                  <p className="text-sm break-words">
                    <span className="text-muted-foreground">Дописано в промпт: </span>
                    <span lang="en">{attempt.added}</span>
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <section aria-labelledby="original-title" className="flex flex-col gap-3 md:sticky md:top-4 md:self-start">
          <h2 id="original-title" className="flex items-center gap-2 text-lg font-semibold">
            Исходное фото
            {data && data.onSite === null && <Badge>на сайте</Badge>}
          </h2>
          <img className="aspect-square w-full rounded-xl border object-cover" src={originalUrl(productId)} alt="Исходное фото товара" />
          {data && data.onSite !== null && (
            <Button variant="outline" disabled={busy} onClick={restore}>
              <Undo2Icon data-icon="inline-start" />
              Вернуть на сайт исходное
            </Button>
          )}
        </section>

        <section aria-labelledby="versions-title" className="flex flex-col gap-3">
          <h2 id="versions-title" className="text-lg font-semibold">
            Версии
          </h2>
          {!data && !error && <p className="text-sm text-muted-foreground">Загружаю…</p>}
          {data?.versions.length === 0 && <p className="text-sm text-muted-foreground">Пока ни одной. Напишите промпт и нажмите «Создать».</p>}
          <ul className="grid gap-4 sm:grid-cols-2">
            {data?.versions.map((version) => (
              <li key={version.id} className="flex flex-col gap-3 rounded-xl border p-3">
                <img className="aspect-square w-full rounded-lg object-cover" loading="lazy" src={versionUrl(version.id)} alt={`Версия: ${version.promptRu}`} />
                <CheckResult check={checks[version.id]} />
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  {formatDate(version.createdAt)}
                  {data.onSite === version.id && <Badge>на сайте</Badge>}
                </p>
                <p className="text-sm break-words">{version.promptRu}</p>
                <p className="text-sm break-words text-muted-foreground" lang="en">
                  {version.promptEn}
                </p>
                <div className="mt-auto flex flex-wrap gap-2">
                  <Button variant="outline" disabled={checks[version.id] === 'running'} onClick={() => check(version)}>
                    {checks[version.id] === 'running' ? (
                      <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />
                    ) : (
                      <ListChecksIcon data-icon="inline-start" />
                    )}
                    {checks[version.id] === 'running' ? 'Проверяю…' : 'Проверить'}
                  </Button>
                  <Button asChild variant="outline">
                    <a href={versionUrl(version.id)} download={fileName(productId, version)}>
                      <DownloadIcon data-icon="inline-start" />
                      Скачать
                    </a>
                  </Button>
                  <Button disabled={busy || data.onSite === version.id} onClick={() => replace(version)}>
                    <UploadIcon data-icon="inline-start" />
                    Заменить на сайте
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}

export function Studio() {
  const [signedIn, setSignedIn] = useState(true)
  const logout = useCallback(() => setSignedIn(false), [])

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Фотостудия</h1>
        <a className="text-sm text-muted-foreground underline" href="/">
          В магазин
        </a>
      </div>
      {signedIn ? <Workspace onLogout={logout} /> : <Login onDone={() => setSignedIn(true)} />}
    </main>
  )
}
