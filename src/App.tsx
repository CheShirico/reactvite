import { useState } from 'react'
import { categories, formatPrice, products, type Category, type Product } from '../shared/catalog.ts'
import { CartDialog } from './CartDialog.tsx'
import { BagIcon, LogoMark, MoonIcon, SunIcon } from './Icons.tsx'
import { photos } from './photos.ts'
import { ProductArt } from './ProductArt.tsx'
import { ProductImage } from './ProductImage.tsx'
import { Stepper } from './Stepper.tsx'
import { useCart } from './useCart.ts'
import { useTheme } from './useTheme.ts'

type Filter = Category | 'Все'

const filters: Filter[] = ['Все', ...categories]

// Цветовой акцент карточки по категории, цвета заданы в index.css.
const tones: Record<Category, string> = {
  Шейкеры: 'brick',
  Инструменты: 'brass',
  Бокалы: 'teal',
  Наборы: 'plum',
}

const plural = new Intl.PluralRules('ru-RU')
const itemWords: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'товар', few: 'товара' }

function countItems(count: number) {
  return `${count} ${itemWords[plural.select(count)] ?? 'товаров'}`
}

function ProductCard({ product, cart }: { product: Product; cart: ReturnType<typeof useCart> }) {
  const quantity = cart.quantityOf(product.id)

  return (
    <li className="card" data-tone={tones[product.category]}>
      <div className="stage">
        <ProductImage product={product} />
      </div>
      <div className="card-body">
        <p className="eyebrow">{product.category}</p>
        <h3>{product.name}</h3>
        <p className="description">{product.description}</p>
        <div className="card-footer">
          <p className="price">{formatPrice(product.price)}</p>
          {quantity ? (
            <Stepper name={product.name} quantity={quantity} onChange={(next) => cart.setQuantity(product.id, next)} />
          ) : (
            <button type="button" className="button primary" onClick={() => cart.setQuantity(product.id, 1)} aria-label={`В корзину: ${product.name}`}>
              В корзину
            </button>
          )}
        </div>
      </div>
    </li>
  )
}

function App() {
  const cart = useCart()
  const { theme, toggle } = useTheme()
  const [filter, setFilter] = useState<Filter>('Все')
  const [cartOpen, setCartOpen] = useState(false)

  const visible = filter === 'Все' ? products : products.filter((product) => product.category === filter)
  const themeLabel = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'

  return (
    <>
      <header className="topbar">
        <div className="container topbar-row">
          <a className="logo" href="/">
            <LogoMark />
            <span>Old Bricks Bar</span>
          </a>
          <div className="topbar-actions">
            <button type="button" className="icon-button" onClick={toggle} aria-label={themeLabel} title={themeLabel}>
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>
            <button type="button" className="cart-button" onClick={() => setCartOpen(true)} aria-label={`Корзина: ${countItems(cart.count)}`}>
              <BagIcon />
              <span className="cart-label">Корзина</span>
              {cart.count > 0 && <span className="badge">{cart.count}</span>}
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="hero container">
          <p className="eyebrow">Домашний бар</p>
          <h1>
            Смешивайте <em>как за стойкой</em>
          </h1>
          <p className="lead">Шейкеры, инструменты, бокалы и готовые наборы для коктейлей дома.</p>
          <a className="button primary" href="#catalog">
            Смотреть каталог
          </a>
          <ul className="perks">
            <li>Оплата при получении</li>
            <li>Подтверждаем заказ по телефону</li>
          </ul>
          <div className="hero-art" aria-hidden="true">
            <div className="tile" data-tone="brick">
              <ProductArt kind="cobbler" />
            </div>
            <div className="tile" data-tone="teal">
              <ProductArt kind="coupe" />
            </div>
            <div className="tile" data-tone="brass">
              <ProductArt kind="jigger" />
            </div>
          </div>
        </section>

        <section id="catalog" className="catalog" aria-labelledby="catalog-title">
          <h2 id="catalog-title" className="container">
            Каталог
          </h2>

          <div className="filters">
            <div className="container filters-row" role="group" aria-label="Категории">
              {filters.map((item) => (
                <button key={item} type="button" className="chip" aria-pressed={item === filter} onClick={() => setFilter(item)}>
                  {item}
                </button>
              ))}
            </div>
          </div>

          <ul className="grid container">
            {visible.map((product) => (
              <ProductCard key={product.id} product={product} cart={cart} />
            ))}
          </ul>
        </section>
      </main>

      <footer className={cart.count > 0 ? 'has-cartbar' : undefined}>
        <div className="container">
          <p className="footer-title">The Old Bricks Bar</p>
          <p>Товары и цены на сайте примерные, фотографии иллюстративные.</p>
          <details className="credits">
            <summary>Авторы фотографий</summary>
            <p>Фото обрезаны под формат карточки.</p>
            <ul>
              {products.map((product) => {
                const photo = photos[product.id]
                return (
                  photo && (
                    <li key={product.id}>
                      <a href={photo.source} target="_blank" rel="noreferrer">
                        {product.name}
                      </a>
                      : {photo.author},{' '}
                      <a href={photo.licenseUrl} target="_blank" rel="noreferrer">
                        {photo.license}
                      </a>
                    </li>
                  )
                )
              })}
            </ul>
          </details>
        </div>
      </footer>

      {cart.count > 0 && (
        <button type="button" className="cartbar button primary" onClick={() => setCartOpen(true)}>
          <span>{countItems(cart.count)}</span>
          <strong>{formatPrice(cart.total)}</strong>
        </button>
      )}

      <CartDialog open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} />
    </>
  )
}

export default App
