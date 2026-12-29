// «Фотостудия»: вход владельца, перевод промпта, новые версии фото, их проверка и замена фото на сайте.
import questionsFile from '../check-questions.txt?raw'
import { productsById } from '../shared/catalog.ts'
import { parseChecks, parseQuestions } from '../shared/check.ts'
import { MAX_PROMPT_LENGTH, OUTPUT_SIZE, type ProductVersions } from '../shared/studio.ts'

const IMAGE_MODEL = '@cf/black-forest-labs/flux-2-klein-4b'
const TRANSLATE_MODEL = '@cf/google/gemma-4-26b-a4b-it'
const CHECK_MODEL = '@cf/google/gemma-4-26b-a4b-it'
const MAX_UPLOAD_BYTES = 1_500_000
const COOKIE = 'studio'
// правило для каждой новой картинки; дописывается кодом, чтобы модель-переводчик не могла его пропустить
const PHOTO_RULE =
  'The result must look like one real photograph: the product and its surroundings share the same light, contrast, exposure and colour temperature, reflections on metal and glass show only the surroundings visible in this picture, and contact shadows are natural. The shape and material of the product stay the same.'
const SESSION_SECONDS = 30 * 24 * 60 * 60

// ключи картинок в KV; номер версии в ключе фото на сайте не даёт отдать предыдущую замену из кэша KV
const versionKey = (id: number) => `version:${id}`
const siteKey = (productId: string, versionId: number) => `site:${productId}:${versionId}`

const json = (body: unknown, status = 200, headers?: HeadersInit) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } })
const error = (status: number, message: string) => json({ error: message }, status)

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Значение cookie выводится из пароля: смена пароля отменяет все входы. */
const sessionToken = (password: string) => sha256(`studio-session:${password}`)

async function isOwner(request: Request, password: string): Promise<boolean> {
  const cookie = request.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})`))?.[1]
  return cookie !== undefined && cookie === (await sessionToken(password))
}

async function login(request: Request, env: Env, password: string): Promise<Response> {
  // подбор пароля: те же 5 попыток в минуту с адреса, что и у консультанта, но отдельный счётчик
  const address = request.headers.get('cf-connecting-ip') ?? 'local'
  if (!(await env.VISITOR_LIMIT.limit({ key: `studio:${address}` })).success) return error(429, 'Слишком много попыток. Подождите минуту.')

  const body = (await request.json().catch(() => null)) as { password?: unknown } | null
  if (typeof body?.password !== 'string' || (await sha256(body.password)) !== (await sha256(password))) return error(401, 'Неверный пароль')

  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  return json({}, 200, { 'set-cookie': `${COOKIE}=${await sessionToken(password)}; Path=/api/studio; Max-Age=${SESSION_SECONDS}; HttpOnly; SameSite=Strict${secure}` })
}

async function translate(request: Request, env: Env): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { prompt?: unknown; productId?: unknown } | null
  const product = productsById.get(String(body?.productId ?? ''))
  if (!product) return error(400, 'Некорректный запрос')
  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : ''
  if (!prompt) return error(400, 'Напишите промпт')
  if (prompt.length > MAX_PROMPT_LENGTH) return error(400, `Промпт не длиннее ${MAX_PROMPT_LENGTH} символов`)

  const result = (await env.AI.run(TRANSLATE_MODEL, {
    messages: [
      {
        role: 'system',
        // модель картинок не знает, что за предмет на фото и как им пользуются: это дописывается здесь
        content: `You turn the owner's request (usually in Russian) into an English prompt for an image editing model that edits a product photo.
The product in the photo: "${product.name}". ${product.description}
Keep every detail of the request. Call the product by its English name.
If the request only changes the background, light, colours or cleanliness, translate it and add nothing.
If it asks to show the product in use, or on, in or together with another object, write two to four sentences that describe the finished picture: which object suits this product, exactly where the product is, which way up it stands, which of its parts touch or go around the object and which parts are hidden inside it, and a camera angle that shows this clearly. The product itself keeps the shape and material it has in the photo.
Reply with the prompt only.`,
      },
      { role: 'user', content: prompt },
    ],
    temperature: 0,
    max_completion_tokens: 1000,
    // без рассуждений: перевод нужен сразу
    chat_template_kwargs: { enable_thinking: false },
  })) as { choices?: { message?: { content?: string | null } }[] }

  const translation = result.choices?.[0]?.message?.content?.trim()
  if (!translation) return error(502, 'Не удалось перевести промпт, попробуйте ещё раз')
  return json({ translation: `${translation.replace(/[.\s]*$/, '.')} ${PHOTO_RULE}` })
}

/** PNG, JPEG или WebP по первым байтам. */
function imageType(bytes: Uint8Array): string | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return 'image/png'
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg'
  if (bytes[0] === 0x52 && bytes[8] === 0x57) return 'image/webp'
  return null
}

async function readImage(value: unknown): Promise<File | null> {
  // в типах FormData значение — строка или File
  if (!(value instanceof File) || value.size === 0 || value.size > MAX_UPLOAD_BYTES) return null
  return imageType(new Uint8Array(await value.slice(0, 12).arrayBuffer())) ? value : null
}

async function createVersion(request: Request, env: Env): Promise<Response> {
  const form = await request.formData().catch(() => null)
  const productId = String(form?.get('productId') ?? '')
  const promptRu = String(form?.get('promptRu') ?? '').trim()
  const promptEn = String(form?.get('promptEn') ?? '').trim()
  const source = await readImage(form?.get('image'))
  if (!productsById.has(productId) || !source) return error(400, 'Некорректный запрос')
  if (!promptRu || !promptEn || promptRu.length > MAX_PROMPT_LENGTH || promptEn.length > MAX_PROMPT_LENGTH * 4) return error(400, 'Некорректный промпт')

  const input = new FormData()
  input.append('prompt', promptEn)
  input.append('input_image_0', source)
  input.append('width', String(OUTPUT_SIZE))
  input.append('height', String(OUTPUT_SIZE))
  // FormData не отдаёт своё тело и boundary напрямую: сериализуем через Response
  const multipart = new Response(input)

  let result: { image?: string }
  try {
    result = (await env.AI.run(IMAGE_MODEL, {
      multipart: { body: multipart.body!, contentType: multipart.headers.get('content-type')! },
    })) as { image?: string }
  } catch (cause) {
    // 3030: фильтр самой модели забраковал нарисованный кадр. Бывает и на безобидных фото, следующий кадр будет другим
    if (!(cause instanceof Error && cause.message.startsWith('3030'))) throw cause
    console.warn('Фильтр модели отклонил кадр', productId, promptEn)
    return error(422, 'Фильтр модели отклонил получившийся кадр. Такое бывает и без причины: нажмите «Создать» ещё раз, а если повторится — напишите промпт иначе')
  }
  if (!result.image) return error(502, 'Модель не вернула картинку, попробуйте ещё раз')

  const bytes = Uint8Array.from(atob(result.image), (char) => char.charCodeAt(0))
  const mime = imageType(bytes)
  if (!mime) {
    console.error('Неподходящая картинка от модели', bytes.length)
    return error(502, 'Картинку не удалось сохранить, попробуйте ещё раз')
  }

  const { meta } = await env.DB.prepare('INSERT INTO photo_versions (product_id, prompt_ru, prompt_en, mime) VALUES (?, ?, ?, ?)')
    .bind(productId, promptRu, promptEn, mime)
    .run()
  const id = meta.last_row_id
  try {
    await env.PHOTOS.put(versionKey(id), bytes)
  } catch (cause) {
    // без картинки строка не нужна
    await env.DB.prepare('DELETE FROM photo_versions WHERE id = ?').bind(id).run()
    throw cause
  }
  return json({ id }, 201)
}

/** Картинка для модели с картинками: data URL внутри сообщения. */
function imagePart(bytes: Uint8Array) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return { type: 'image_url' as const, image_url: { url: `data:${imageType(bytes)};base64,${btoa(binary)}` } }
}

/** Отвечает на вопросы из check-questions.txt по исходному фото (присылает страница), версии из хранилища и промпту владельца. */
async function checkVersion(request: Request, env: Env): Promise<Response> {
  const form = await request.formData().catch(() => null)
  const versionId = Number(form?.get('versionId'))
  const original = await readImage(form?.get('image'))
  if (!Number.isInteger(versionId) || !original) return error(400, 'Некорректный запрос')

  const questions = parseQuestions(questionsFile)
  if (questions.length === 0) return error(503, 'В check-questions.txt нет вопросов')

  const row = await env.DB.prepare('SELECT product_id, prompt_ru FROM photo_versions WHERE id = ?').bind(versionId).first<{ product_id: string; prompt_ru: string }>()
  const product = productsById.get(row?.product_id ?? '')
  const version = product ? await env.PHOTOS.get(versionKey(versionId), 'arrayBuffer') : null
  if (!row || !product || !version) return error(404, 'Версия не найдена')

  const result = (await env.AI.run(CHECK_MODEL, {
    messages: [
      {
        role: 'system',
        content:
          'Ты придирчиво проверяешь фото для интернет-магазина. Первая картинка — настоящее фото товара, вторая — новая, нарисованная по нему. Сравнивай именно с первой картинкой, форму, детали и число предметов. На каждый вопрос сначала напиши одну короткую фразу по-русски, что ты увидел на новой картинке, потом ответь на сам вопрос «да» или «нет», не противореча этой фразе. Если сомневаешься, отвечай «нет». Новый фон и обстановка нужны по замыслу и лишними не считаются. Лишнее — это посторонние или выдуманные предметы, детали, люди и надписи, из-за которых покупатель может неверно понять, что он получит.',
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: `Товар: «${product.name}».\nИсходное фото:` },
          imagePart(new Uint8Array(await original.arrayBuffer())),
          { type: 'text', text: 'Новая картинка:' },
          imagePart(new Uint8Array(version)),
          { type: 'text', text: `Промпт владельца, по которому рисовали новую картинку: «${row.prompt_ru}»\nВопросы:\n${questions.map((question, index) => `${index + 1}. ${question}`).join('\n')}` },
        ],
      },
    ],
    temperature: 0,
    max_completion_tokens: 2000,
    chat_template_kwargs: { enable_thinking: false },
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'photo_check',
        schema: {
          type: 'object',
          properties: {
            answers: {
              type: 'array',
              minItems: questions.length,
              maxItems: questions.length,
              items: { type: 'object', properties: { reason: { type: 'string' }, answer: { type: 'string', enum: ['да', 'нет'] } }, required: ['reason', 'answer'] },
            },
          },
          required: ['answers'],
        },
      },
    },
  })) as { choices?: { message?: { content?: string | null } }[] }

  const reply = result.choices?.[0]?.message?.content ?? ''
  const checks = parseChecks(reply, questions)
  if (!checks) {
    console.error('Непонятный ответ проверки', reply.slice(0, 500))
    return error(502, 'Модель ответила непонятно, нажмите «Проверить» ещё раз')
  }
  return json({ checks })
}

/** Одна строка для промпта по тому, что не прошло проверку. Прежний промпт страница оставляет как есть. */
async function fixPrompt(request: Request, env: Env): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { productId?: unknown; promptRu?: unknown; promptEn?: unknown; problems?: unknown } | null
  const product = productsById.get(String(body?.productId ?? ''))
  const promptRu = typeof body?.promptRu === 'string' ? body.promptRu.trim() : ''
  const promptEn = typeof body?.promptEn === 'string' ? body.promptEn.trim() : ''
  const problems = Array.isArray(body?.problems) ? body.problems.filter((item) => typeof item === 'string').slice(0, 20) : []
  if (!product || !promptRu || !promptEn || problems.length === 0) return error(400, 'Некорректный запрос')

  const result = (await env.AI.run(TRANSLATE_MODEL, {
    messages: [
      {
        role: 'system',
        content:
          'You improve a prompt for an image editing model that edits a product photo. A check of the last picture found problems. Write ONE short English sentence to append to the prompt so that the next picture does not have them. Describe what the picture must show. Never contradict the request of the owner: a background or an object the owner asked for must stay. Do not repeat sentences already in the prompt. Reply with the sentence only.',
      },
      {
        role: 'user',
        content: `Product: "${product.name}".\nRequest of the owner: ${promptRu.slice(0, MAX_PROMPT_LENGTH)}\nCurrent prompt:\n${promptEn.slice(0, MAX_PROMPT_LENGTH * 4)}\nProblems found (in Russian):\n${problems.join('\n').slice(0, 2000)}`,
      },
    ],
    temperature: 0.2,
    max_completion_tokens: 200,
    chat_template_kwargs: { enable_thinking: false },
  })) as { choices?: { message?: { content?: string | null } }[] }

  const line = result.choices?.[0]?.message?.content?.trim().split('\n')[0].slice(0, 300)
  if (!line) return error(502, 'Не удалось дописать промпт')
  return json({ line })
}

async function listVersions(env: Env, productId: string): Promise<Response> {
  const [versions, onSite] = await Promise.all([
    env.DB.prepare(
      'SELECT id, prompt_ru AS promptRu, prompt_en AS promptEn, mime, created_at AS createdAt FROM photo_versions WHERE product_id = ? ORDER BY id DESC',
    )
      .bind(productId)
      .all<ProductVersions['versions'][number]>(),
    env.DB.prepare('SELECT version_id FROM site_photos WHERE product_id = ?').bind(productId).first<number>('version_id'),
  ])
  return json({ versions: versions.results, onSite } satisfies ProductVersions)
}

async function imageResponse(env: Env, key: string, mime: string | null, cache: string): Promise<Response> {
  const image = mime ? await env.PHOTOS.get(key, 'stream') : null
  if (!mime || !image) return error(404, 'Не найдено')
  return new Response(image, { headers: { 'content-type': mime, 'cache-control': cache, 'x-content-type-options': 'nosniff' } })
}

/** Ставит версию на сайт. Картинку, уменьшенную до размера каталога, присылает страница. */
async function replaceOnSite(request: Request, env: Env): Promise<Response> {
  const form = await request.formData().catch(() => null)
  const versionId = Number(form?.get('versionId'))
  const image = await readImage(form?.get('image'))
  if (!Number.isInteger(versionId) || !image) return error(400, 'Некорректный запрос')

  const productId = await env.DB.prepare('SELECT product_id FROM photo_versions WHERE id = ?').bind(versionId).first<string>('product_id')
  if (!productId) return error(404, 'Версия не найдена')

  const bytes = new Uint8Array(await image.arrayBuffer())
  // сначала картинка, потом строка: сайт не должен увидеть замену без файла
  await env.PHOTOS.put(siteKey(productId, versionId), bytes)
  await env.DB.prepare(
    `INSERT INTO site_photos (product_id, version_id, mime) VALUES (?, ?, ?)
     ON CONFLICT (product_id) DO UPDATE SET version_id = excluded.version_id, mime = excluded.mime`,
  )
    .bind(productId, versionId, imageType(bytes))
    .run()
  return json({})
}

async function route(request: Request, env: Env, path: string): Promise<Response> {
  const password = env.STUDIO_PASSWORD
  if (!password) return error(503, 'Пароль студии не задан: добавьте секрет STUDIO_PASSWORD')

  // чужая страница не должна менять что-либо от имени вошедшего владельца
  const origin = request.headers.get('origin')
  if (request.method !== 'GET' && origin !== null && origin !== new URL(request.url).origin) return error(403, 'Запрещено')

  const action = `${request.method} ${path}`
  if (action === 'POST /login') return login(request, env, password)
  if (!(await isOwner(request, password))) return error(401, 'Нужен вход')

  if (action === 'POST /translate') return translate(request, env)
  if (action === 'POST /versions') return createVersion(request, env)
  if (action === 'POST /site') return replaceOnSite(request, env)
  if (action === 'POST /check') return checkVersion(request, env)
  if (action === 'POST /fix') return fixPrompt(request, env)

  const product = path.match(/^\/products\/([a-z0-9-]+)$/)?.[1]
  if (product) {
    if (request.method === 'GET') return listVersions(env, product)
    // вернуть на сайт исходное фото
    if (request.method === 'DELETE') {
      await env.DB.prepare('DELETE FROM site_photos WHERE product_id = ?').bind(product).run()
      return json({})
    }
  }

  const version = path.match(/^\/versions\/(\d+)\/image$/)?.[1]
  if (version && request.method === 'GET') {
    const id = Number(version)
    const mime = await env.DB.prepare('SELECT mime FROM photo_versions WHERE id = ?').bind(id).first<string>('mime')
    return imageResponse(env, versionKey(id), mime, 'private, max-age=31536000, immutable')
  }

  return error(404, 'Не найдено')
}

export async function handleStudio(request: Request, env: Env, path: string): Promise<Response> {
  try {
    return await route(request, env, path)
  } catch (cause) {
    console.error('Фотостудия: ошибка', cause)
    return error(502, cause instanceof Error ? `Не получилось: ${cause.message}` : 'Не получилось, попробуйте ещё раз')
  }
}

/** Публичная часть: какие фото заменены и сами картинки. */
export async function handlePhotos(env: Env, path: string): Promise<Response> {
  if (path === '') {
    const { results } = await env.DB.prepare('SELECT product_id, version_id FROM site_photos').all<{ product_id: string; version_id: number }>()
    return Response.json(Object.fromEntries(results.map((row) => [row.product_id, row.version_id])), { headers: { 'cache-control': 'no-cache' } })
  }
  const productId = path.slice(1)
  const row = await env.DB.prepare('SELECT version_id, mime FROM site_photos WHERE product_id = ?').bind(productId).first<{ version_id: number; mime: string }>()
  return imageResponse(env, siteKey(productId, row?.version_id ?? 0), row?.mime ?? null, 'public, max-age=86400')
}
