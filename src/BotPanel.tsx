import { Button } from '@/components/ui/button'
import { MessageCircleIcon } from 'lucide-react'
import { categories, products } from '../shared/catalog.ts'
import { botUrl } from './telegram.ts'

/** Панель перехода в Telegram-бота: колонка на категорию, ссылка открывает в боте карточку товара. */
export function BotPanel({ className }: { className: string }) {
  return (
    <section id="telegram" className="scroll-mt-16 border-t bg-muted/40 py-10" aria-labelledby="bot-title">
      <div className={className}>
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 id="bot-title" className="text-2xl font-semibold tracking-tight">
              Спросите в Telegram
            </h2>
            <p className="text-sm text-muted-foreground">Выберите товар, и бот расскажет о нём и назовёт цену.</p>
          </div>
          <Button asChild>
            <a href={botUrl()} target="_blank" rel="noreferrer">
              <MessageCircleIcon data-icon="inline-start" />
              Открыть бота
            </a>
          </Button>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4">
          {categories.map((category) => (
            <nav key={category} aria-label={`${category} в боте`}>
              <h3 className="mb-2 font-semibold">{category}</h3>
              <ul>
                {products
                  .filter((product) => product.category === category)
                  .map((product) => (
                    <li key={product.id}>
                      <a
                        className="block py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                        href={botUrl(product.id)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {product.name}
                      </a>
                    </li>
                  ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
    </section>
  )
}
