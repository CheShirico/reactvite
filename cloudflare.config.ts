import { bindings, defineConfig } from 'cf/config'
import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'reactvite',
    compatibilityDate: '2026-12-08',
    entrypoint,
    env: {
      DB: bindings.d1({ id: '33b8700f-e792-4d6f-8a10-4b2e676bfaf2', name: 'old-bricks-shop' }),
      // картинки «Фотостудии»; их описания — в D1
      PHOTOS: bindings.kv({ id: '2636c8e2c69e4caea2d983e48cdd5679' }),
      // локально модель тоже вызывается в Cloudflare: своей копии Workers AI нет
      AI: bindings.ai({ dev: { remote: true } }),
      // пароль «Фотостудии»: задаётся секретом в Cloudflare, локально — в .dev.vars
      STUDIO_PASSWORD: bindings.secret(),
      // консультант тратит квоту Workers AI: не больше 5 вопросов в минуту с одного адреса и 30 со всех вместе
      VISITOR_LIMIT: bindings.rateLimit({ namespace: '20261217', simple: { limit: 5, period: 60 } }),
      TOTAL_LIMIT: bindings.rateLimit({ namespace: '20261218', simple: { limit: 30, period: 60 } }),
    },
    assets: {
      notFoundHandling: '404-page',
      runWorkerFirst: ['/api/*'],
    },
    observability: {
      enabled: true,
    },
  },
})
