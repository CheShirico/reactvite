import { useState } from 'react'
import { categories, formatPrice, products, type Category } from '../shared/catalog.ts'
import { CartDialog } from './CartDialog.tsx'
import { ProductArt } from './ProductArt.tsx'
import { useCart } from './useCart.ts'

type Filter = Category | 'Все'

const filters: Filter[] = ['Все', ...categories]

function App() {
  const cart = useCart()
  const [filter, setFilter] = useState<Filter>('Все')
  const [cartOpen, setCartOpen] = useState(false)

  const visible = filter === 'Все' ? products : products.filter((product) => product.category === filter)

  return (
    <>
      <header className="topbar">
        <a className="logo" href="/">
          The Old Bricks Bar
        </a>
        <button type="button" className="cart-button" onClick={() => setCartOpen(true)}>
          Корзина
          <span className="badge">{cart.count}</span>
        </button>
      </header>

      <section className="hero">
        <h1>Барные аксессуары</h1>
        <p>Шейкеры, инструменты и бокалы, чтобы смешивать дома как за стойкой.</p>
      </section>

      <main>
        <div className="filters" role="group" aria-label="Категории">
          {filters.map((item) => (
            <button key={item} type="button" aria-pressed={item === filter} onClick={() => setFilter(item)}>
              {item}
            </button>
          ))}
        </div>

        <ul className="grid">
          {visible.map((product) => {
            const quantity = cart.quantityOf(product.id)
            return (
              <li key={product.id} className="card">
                <ProductArt kind={product.art} />
                <h2>{product.name}</h2>
                <p className="muted">{product.description}</p>
                <div className="card-footer">
                  <strong>{formatPrice(product.price)}</strong>
                  <button
                    type="button"
                    className={quantity ? 'secondary' : 'primary'}
                    onClick={() => (quantity ? setCartOpen(true) : cart.setQuantity(product.id, 1))}
                    aria-label={quantity ? `Открыть корзину, в ней ${product.name}` : `В корзину: ${product.name}`}
                  >
                    {quantity ? `В корзине: ${quantity}` : 'В корзину'}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      </main>

      <footer>
        <p>Оплата при получении. Товары и цены на сайте примерные.</p>
      </footer>

      <CartDialog open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} />
    </>
  )
}

export default App
