import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

/**
 * При сборке встраивает стили в index.html (без отдельного блокирующего запроса)
 * и создаёт _headers: в CSP нужны хеши встроенных скриптов, поэтому файл собирается здесь.
 */
export function productionHtml(): Plugin {
  return {
    name: 'production-html',
    apply: 'build',
    applyToEnvironment: (environment) => environment.name === 'client',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const inlined = new Set<string>()
        const scripts = new Set<string>()
        // index.html — магазин, studio.html — «Фотостудия»
        for (const name of ['index.html', 'studio.html']) {
          const page = bundle[name]
          if (page?.type !== 'asset') this.error(`${name} не найден в сборке`)

          // браузер считает хеш по тексту с переводами строк LF
          let html = String(page.source).replace(/\r\n/g, '\n')
          html = html.replace(/<link rel="stylesheet"[^>]*href="\/([^"]+\.css)"[^>]*>/g, (tag, fileName: string) => {
            const style = bundle[fileName]
            if (style?.type !== 'asset') return tag
            inlined.add(fileName)
            return `<style>${style.source}</style>`
          })
          page.source = html

          for (const [, code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
            scripts.add(`'sha256-${createHash('sha256').update(code).digest('base64')}'`)
          }
        }
        // удаляем только после обеих страниц: стили у них общие
        for (const fileName of inlined) delete bundle[fileName]
        const policy = [
          "default-src 'self'",
          `script-src 'self' ${[...scripts].join(' ')}`,
          // style-src с 'unsafe-inline': встроенные стили страницы и компонентов Radix
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data:",
          "font-src 'self' data:",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'self'",
          "frame-ancestors 'none'",
          "require-trusted-types-for 'script'",
        ].join('; ')

        this.emitFile({
          type: 'asset',
          fileName: '_headers',
          source: `/*
  Content-Security-Policy: ${policy}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Cross-Origin-Opener-Policy: same-origin
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/products/*
  Cache-Control: public, max-age=604800

/bg/*
  Cache-Control: public, max-age=604800
`,
        })
      },
    },
  }
}
