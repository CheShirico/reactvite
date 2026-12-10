import { bindings, defineConfig } from 'cf/config'
import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'reactvite',
    compatibilityDate: '2026-12-08',
    entrypoint,
    env: {
      DB: bindings.d1({ id: '33b8700f-e792-4d6f-8a10-4b2e676bfaf2', name: 'old-bricks-shop' }),
    },
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    observability: {
      enabled: true,
    },
  },
})
