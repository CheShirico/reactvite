import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { ShoppingCartIcon } from 'lucide-react'
import { formatPrice, type Product } from '../shared/catalog.ts'
import { cardSizes } from './photos.ts'
import { ProductImage } from './ProductImage.tsx'
import { Stepper } from './Stepper.tsx'
import type { useCart } from './useCart.ts'

interface Props {
  product: Product
  cart: ReturnType<typeof useCart>
  onOpen: () => void
}

export function ProductCard({ product, cart, onOpen }: Props) {
  const quantity = cart.quantityOf(product.id)

  return (
    // на телефоне отступы меньше: в ряду две узкие карточки
    <Card className="relative h-full pt-0 transition-shadow [--card-spacing:--spacing(3)] hover:ring-primary/60 sm:[--card-spacing:--spacing(5)]">
      {/* вся карточка открывает подробности; кнопки корзины лежат выше этого слоя */}
      <button
        type="button"
        className="absolute inset-0 z-10 cursor-pointer rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
        onClick={onOpen}
        aria-label={`Подробнее: ${product.name}`}
        aria-haspopup="dialog"
      />
      <ProductImage product={product} className="aspect-square" sizes={cardSizes} />
      <CardHeader>
        <CardDescription>{product.category}</CardDescription>
        <CardTitle>
          <h3>{product.name}</h3>
        </CardTitle>
        <CardDescription className="hidden sm:block">{product.description}</CardDescription>
      </CardHeader>
      <CardContent className="mt-auto">
        <p className="text-lg font-semibold whitespace-nowrap">{formatPrice(product.price)}</p>
      </CardContent>
      <CardFooter className="relative z-20 block">
        {quantity ? (
          <Stepper name={product.name} quantity={quantity} onChange={(next) => cart.setQuantity(product.id, next)} />
        ) : (
          <Button className="w-full" onClick={() => cart.setQuantity(product.id, 1)} aria-label={`В корзину: ${product.name}`}>
            <ShoppingCartIcon data-icon="inline-start" />
            В корзину
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
