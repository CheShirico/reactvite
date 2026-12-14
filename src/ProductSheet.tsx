import { Button } from '@/components/ui/button'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { MessageCircleIcon, ShoppingCartIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { formatPrice, type Product } from '../shared/catalog.ts'
import { ProductImage } from './ProductImage.tsx'
import { Stepper } from './Stepper.tsx'
import { botUrl } from './telegram.ts'
import type { useCart } from './useCart.ts'
import { useMediaQuery } from './useMediaQuery.ts'

interface Props {
  product: Product | null
  cart: ReturnType<typeof useCart>
  onClose: () => void
  onOpenCart: () => void
}

/** Подробная карточка товара: открывается по нажатию на товар в каталоге. */
export function ProductSheet({ product, cart, onClose, onOpenCart }: Props) {
  const wide = useMediaQuery('(min-width: 640px)')
  // пока панель закрывается, в ней остаётся прежний товар
  const [shown, setShown] = useState(product)
  if (product && product !== shown) setShown(product)

  if (!shown) return null
  const quantity = cart.quantityOf(shown.id)

  return (
    <Sheet open={product !== null} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side={wide ? 'right' : 'bottom'}
        showCloseButton={false}
        className="gap-0 overflow-y-auto data-[side=bottom]:max-h-[92dvh] data-[side=bottom]:rounded-t-2xl data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <SheetHeader className="sticky top-0 z-10 flex-row items-center justify-between gap-3 bg-popover">
          <SheetTitle className="text-lg">{shown.name}</SheetTitle>
          <SheetClose asChild>
            <Button variant="ghost" size="icon-lg" aria-label="Закрыть описание товара">
              <XIcon />
            </Button>
          </SheetClose>
        </SheetHeader>

        <div className="flex flex-col gap-4 px-4 pb-[calc(24px+env(safe-area-inset-bottom))]">
          <ProductImage product={shown} className="aspect-4/3 shrink-0 rounded-xl sm:aspect-square" sizes="(min-width: 640px) 416px, calc(100vw - 32px)" />
          <div className="flex flex-col gap-1">
            <p className="text-muted-foreground">{shown.category}</p>
            <SheetDescription className="text-base text-foreground">{shown.description}</SheetDescription>
          </div>
          <p className="text-2xl font-semibold">{formatPrice(shown.price)}</p>

          {quantity ? (
            <div className="flex flex-col gap-2">
              <Stepper name={shown.name} quantity={quantity} onChange={(next) => cart.setQuantity(shown.id, next)} />
              <Button size="lg" onClick={onOpenCart}>
                Перейти в корзину
              </Button>
            </div>
          ) : (
            <Button size="lg" onClick={() => cart.setQuantity(shown.id, 1)}>
              <ShoppingCartIcon data-icon="inline-start" />В корзину
            </Button>
          )}
          <Button asChild size="lg" variant="outline">
            <a href={botUrl(shown.id)} target="_blank" rel="noreferrer">
              <MessageCircleIcon data-icon="inline-start" />
              Спросить в Telegram
            </a>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
