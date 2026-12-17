import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { BanknoteIcon, MartiniIcon, MessageCircleIcon, MoonIcon, PhoneIcon, ShoppingCartIcon, SunIcon } from 'lucide-react'
import { useState } from 'react'
import { categories, formatPrice, products, type Category, type Product } from '../shared/catalog.ts'
import { Backdrop } from './Backdrop.tsx'
import { BotPanel } from './BotPanel.tsx'
import { CartDialog } from './CartDialog.tsx'
import { Consultant } from './Consultant.tsx'
import { HowToOrder } from './HowToOrder.tsx'
import { photos } from './photos.ts'
import { ProductCard } from './ProductCard.tsx'
import { ProductSheet } from './ProductSheet.tsx'
import { SiteMenu, SiteNav } from './SiteNav.tsx'
import { botUrl } from './telegram.ts'
import { useCart } from './useCart.ts'
import { useTheme } from './useTheme.ts'
import { useWebMcp } from './useWebMcp.ts'

type Filter = Category | 'Все'

const filters: Filter[] = ['Все', ...categories]

// Товары на первом экране: все сняты в баре, позади них фото самого зала.
const heroPhotos = [
  { id: 'cobbler-shaker', className: 'col-span-2 row-span-2', sizes: '(min-width: 1152px) 356px, (min-width: 768px) 31vw, 63vw' },
  { id: 'rocks-glasses', className: '', sizes: '(min-width: 1152px) 176px, (min-width: 768px) 16vw, 32vw' },
  { id: 'wine-glass', className: '', sizes: '(min-width: 1152px) 176px, (min-width: 768px) 16vw, 32vw' },
]

const plural = new Intl.PluralRules('ru-RU')
const itemWords: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'товар', few: 'товара' }

function countItems(count: number) {
  return `${count} ${itemWords[plural.select(count)] ?? 'товаров'}`
}

const container = 'mx-auto w-full max-w-6xl px-4 sm:px-6'

function App() {
  const cart = useCart()
  const { theme, toggle } = useTheme()
  const [filter, setFilter] = useState<Filter>('Все')
  const [cartOpen, setCartOpen] = useState(false)
  const [selected, setSelected] = useState<Product | null>(null)
  useWebMcp(cart, () => setCartOpen(true))

  const visible = filter === 'Все' ? products : products.filter((product) => product.category === filter)
  const themeLabel = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'

  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
        <div className={`${container} flex h-16 items-center justify-between gap-2`}>
          <a className="flex min-w-0 items-center gap-2 font-semibold whitespace-nowrap sm:gap-2.5" href="/">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
              <MartiniIcon className="size-4.5" />
            </span>
            <span className="truncate">Old Bricks Bar</span>
          </a>
          <SiteNav />
          <div className="flex gap-1.5 sm:gap-2">
            <Button variant="outline" size="icon" onClick={toggle} aria-label={themeLabel} title={themeLabel}>
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </Button>
            <Button variant="outline" className="relative min-w-9" onClick={() => setCartOpen(true)} aria-label={`Корзина: ${countItems(cart.count)}`}>
              <ShoppingCartIcon />
              <span className="hidden sm:inline">Корзина</span>
              {cart.count > 0 && <Badge className="absolute -top-1.5 -right-1.5 min-w-5 justify-center px-1">{cart.count}</Badge>}
            </Button>
            <SiteMenu />
          </div>
        </div>
      </header>

      <main>
        <div className="relative isolate">
          <Backdrop name="bar" priority />
          <section className={`${container} grid items-center gap-6 py-6 md:grid-cols-2 md:gap-8 md:py-20`}>
            <div className="flex flex-col items-start gap-4">
              <Badge variant="secondary">Домашний бар</Badge>
              <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Смешивайте как за стойкой</h1>
              <p className="max-w-md text-lg text-muted-foreground">Шейкеры, инструменты, бокалы, посуда и готовые наборы для коктейлей дома.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button asChild size="lg">
                  <a href="#catalog">Смотреть каталог</a>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href={botUrl()} target="_blank" rel="noreferrer">
                    <MessageCircleIcon data-icon="inline-start" />
                    Задать вопрос
                  </a>
                </Button>
              </div>
              <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <BanknoteIcon className="size-4" />
                  Оплата при получении
                </li>
                <li className="flex items-center gap-2">
                  <PhoneIcon className="size-4" />
                  Подтверждаем заказ по телефону
                </li>
              </ul>
            </div>
            <div className="order-first grid aspect-3/2 grid-cols-3 grid-rows-2 gap-2 md:order-none" aria-hidden="true">
              {heroPhotos.map(({ id, className, sizes }) => (
                <div key={id} className={`relative overflow-hidden rounded-xl border bg-muted ${className}`}>
                  <img className="absolute inset-0 size-full object-cover" fetchPriority={id === 'cobbler-shaker' ? 'high' : 'auto'} sizes={sizes} srcSet={photos[id]?.srcSet} src={photos[id]?.src} alt="" />
                </div>
              ))}
            </div>
          </section>
        </div>

        <section id="catalog" className="scroll-mt-16 pb-12" aria-labelledby="catalog-title">
          <h2 id="catalog-title" className={`${container} pb-1 text-2xl font-semibold tracking-tight`}>
            Каталог
          </h2>
          <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)} className="gap-0">
            <div className="sticky top-16 z-30 bg-background/85 py-3 backdrop-blur">
              <div className={container}>
                <div className="overflow-x-auto [scrollbar-width:none]">
                  <TabsList aria-label="Категории">
                    {filters.map((item) => (
                      <TabsTrigger key={item} value={item}>
                        {item}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </div>
              </div>
            </div>
            <TabsContent value={filter} className={container}>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {visible.map((product) => (
                  <li key={product.id}>
                    <ProductCard product={product} cart={cart} onOpen={() => setSelected(product)} />
                  </li>
                ))}
              </ul>
            </TabsContent>
          </Tabs>
        </section>
      </main>

      <HowToOrder className={container} />
      <BotPanel className={container} />

      {/* оставляем место под плавающие кнопки консультанта и корзины */}
      <footer className={`border-t pt-8 ${cart.count > 0 ? 'pb-36 sm:pb-20' : 'pb-20'}`}>
        <div className={container}>
          <p className="font-medium">The Old Bricks Bar</p>
          <p className="text-sm text-muted-foreground">Товары и цены на сайте примерные. Часть фотографий сделана в баре, остальные иллюстративные.</p>
          <Accordion type="single" collapsible className="mt-3">
            <AccordionItem value="credits">
              <AccordionTrigger>Авторы фотографий</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                <p>Фото обрезаны под формат карточки.</p>
                <ul className="list-disc pl-5">
                  {products.map((product) => {
                    const credit = photos[product.id]?.credit
                    return (
                      credit && (
                        <li key={product.id}>
                          <a href={credit.source} target="_blank" rel="noreferrer">
                            {product.name}
                          </a>
                          : {credit.author},{' '}
                          <a href={credit.licenseUrl} target="_blank" rel="noreferrer">
                            {credit.license}
                          </a>
                        </li>
                      )
                    )
                  })}
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </footer>

      {cart.count > 0 && (
        <Button
          size="lg"
          className="fixed inset-x-4 bottom-[calc(12px+env(safe-area-inset-bottom))] z-30 justify-between px-4 shadow-lg sm:hidden"
          onClick={() => setCartOpen(true)}
        >
          <span>{countItems(cart.count)}</span>
          <strong>{formatPrice(cart.total)}</strong>
        </Button>
      )}

      {/* на телефоне поднимается над кнопкой корзины */}
      <Consultant cart={cart} onCheckout={() => setCartOpen(true)} className={cart.count > 0 ? 'bottom-[calc(68px+env(safe-area-inset-bottom))] sm:bottom-4' : 'bottom-[calc(12px+env(safe-area-inset-bottom))] sm:bottom-4'} />

      <ProductSheet
        product={selected}
        cart={cart}
        onClose={() => setSelected(null)}
        onOpenCart={() => {
          setSelected(null)
          setCartOpen(true)
        }}
      />

      <CartDialog open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} />
    </>
  )
}

export default App
