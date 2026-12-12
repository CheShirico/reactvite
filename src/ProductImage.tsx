import { cn } from '@/lib/utils'
import type { Product } from '../shared/catalog.ts'
import { photos } from './photos.ts'
import { ProductArt } from './ProductArt.tsx'

/** Фото товара, а если его нет — рисунок. Название всегда есть рядом текстом, поэтому картинка декоративная. */
export function ProductImage({ product, className }: { product: Product; className?: string }) {
  const photo = photos[product.id]

  return (
    <div className={cn('relative grid place-items-center overflow-hidden bg-muted text-muted-foreground', className)}>
      {photo ? (
        <img
          className="absolute inset-0 size-full object-cover"
          style={{ objectPosition: photo.position }}
          src={photo.src}
          alt=""
          loading="lazy"
          decoding="async"
        />
      ) : (
        <ProductArt kind={product.art} />
      )}
    </div>
  )
}
