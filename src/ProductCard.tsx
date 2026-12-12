import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { ShoppingCartIcon } from 'lucide-react'
import { formatPrice, type Product } from '../shared/catalog.ts'
import { ProductImage } from './ProductImage.tsx'
import { Stepper } from './Stepper.tsx'
import type { useCart } from './useCart.ts'

export function ProductCard({ product, cart }: { product: Product; cart: ReturnType<typeof useCart> }) {
  const quantity = cart.quantityOf(product.id)

  return (
    <Card className="h-full gap-0 py-0">
      <ProductImage product={product} className="aspect-square" />
      <CardContent className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
        <p className="text-xs text-muted-foreground">{product.category}</p>
        <h3 className="font-medium leading-snug">{product.name}</h3>
        <p className="hidden text-muted-foreground sm:block">{product.description}</p>
        <p className="mt-auto pt-2 text-lg font-semibold whitespace-nowrap">{formatPrice(product.price)}</p>
      </CardContent>
      <CardFooter className="block p-2 sm:p-3">
        {quantity ? (
          <Stepper name={product.name} quantity={quantity} onChange={(next) => cart.setQuantity(product.id, next)} />
        ) : (
          <Button className="h-10 w-full" onClick={() => cart.setQuantity(product.id, 1)} aria-label={`В корзину: ${product.name}`}>
            <ShoppingCartIcon data-icon="inline-start" />
            В корзину
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
