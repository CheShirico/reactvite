import { cn } from '@/lib/utils'
import type { Product } from '../shared/catalog.ts'
import { photos } from './photos.ts'
import { ProductArt } from './ProductArt.tsx'

interface Props {
  product: Product
  className?: string
  /** Ширина картинки на экране, чтобы браузер выбрал подходящий файл. */
  sizes: string
}

/** Фото товара, а если его нет — рисунок. Название всегда есть рядом текстом, поэтому картинка декоративная. */
export function ProductImage({ product, className, sizes }: Props) {
  const photo = photos[product.id]

  return (
    <div className={cn('relative grid place-items-center overflow-hidden bg-muted text-muted-foreground', className)}>
      {photo ? (
        <img
          className="absolute inset-0 size-full object-cover"
          loading="lazy"
          decoding="async"
          sizes={sizes}
          srcSet={photo.srcSet}
          src={photo.src}
          width={360}
          height={360}
          alt=""
        />
      ) : (
        product.art && <ProductArt kind={product.art} />
      )}
    </div>
  )
}
