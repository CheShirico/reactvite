import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { MessageCircleIcon, ShoppingCartIcon } from 'lucide-react'
import { formatPrice, type Product } from '../shared/catalog.ts'
import { cardSizes } from './photos.ts'
import { ProductImage } from './ProductImage.tsx'
import { Stepper } from './Stepper.tsx'
import { botUrl } from './telegram.ts'
import type { useCart } from './useCart.ts'

interface Props {
  product: Product
  cart: ReturnType<typeof useCart>
  priority?: 'high' | 'eager'
}

export function ProductCard({ product, cart, priority }: Props) {
  const quantity = cart.quantityOf(product.id)

  return (
    // на телефоне отступы меньше: в ряду две узкие карточки
    <Card className="h-full pt-0 [--card-spacing:--spacing(3)] sm:[--card-spacing:--spacing(5)]">
      <ProductImage product={product} className="aspect-square" sizes={cardSizes} priority={priority} />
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
      <CardFooter className="flex-col gap-1">
        {quantity ? (
          <Stepper name={product.name} quantity={quantity} onChange={(next) => cart.setQuantity(product.id, next)} />
        ) : (
          <Button className="w-full" onClick={() => cart.setQuantity(product.id, 1)} aria-label={`В корзину: ${product.name}`}>
            <ShoppingCartIcon data-icon="inline-start" />
            В корзину
          </Button>
        )}
        <Button asChild variant="ghost" size="sm" className="w-full text-muted-foreground">
          <a href={botUrl(product.id)} target="_blank" rel="noreferrer" aria-label={`Спросить в Telegram: ${product.name}`}>
            <MessageCircleIcon data-icon="inline-start" />
            Спросить
          </a>
        </Button>
      </CardFooter>
    </Card>
  )
}
