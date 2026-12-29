import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { DownloadIcon, ListChecksIcon, LoaderCircleIcon, SparklesIcon, Undo2Icon, UploadIcon } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { categories, products } from '../../shared/catalog.ts'
import type { PhotoCheck } from '../../shared/check.ts'
import { INPUT_SIZE, MAX_PROMPT_LENGTH, SITE_SIZE, versionUrl, type PhotoVersion, type ProductVersions } from '../../shared/studio.ts'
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

type Step = 'translating' | 'creating' | null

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
    setError('')
    setNotice('')
  }

  async function create(event: FormEvent) {
    event.preventDefault()
    const promptRu = prompt.trim()
    if (!promptRu) return
    setError('')
    setNotice('')
    setTranslation('')
    try {
      setStep('translating')
      const { translation: promptEn } = await api<{ translation: string }>('/translate', 'POST', { prompt: promptRu, productId })
      setTranslation(promptEn)

      setStep('creating')
      const form = new FormData()
      form.append('productId', productId)
      form.append('promptRu', promptRu)
      form.append('promptEn', promptEn)
      form.append('image', await resize(originalUrl(productId), INPUT_SIZE, 'image/png'), 'source.png')
      await api('/versions', 'POST', form)
      setData(await load(productId))
    } catch (cause) {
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
      const form = new FormData()
      form.append('versionId', String(version.id))
      form.append('image', await resize(originalUrl(productId), SITE_SIZE, 'image/webp'), 'original.webp')
      save((await api<{ checks: PhotoCheck[] }>('/check', 'POST', form)).checks)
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
        <Button type="submit" className="self-start" disabled={busy || !prompt.trim()}>
          {step ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <SparklesIcon data-icon="inline-start" />}
          {step === 'translating' ? 'Перевожу…' : step === 'creating' ? 'Создаю…' : 'Создать'}
        </Button>

        <div aria-live="polite" className="flex flex-col gap-2 text-sm">
          {translation && (
            <p className="rounded-md bg-muted p-3">
              <span className="text-muted-foreground">Промпт для модели: </span>
              <span lang="en">{translation}</span>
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
