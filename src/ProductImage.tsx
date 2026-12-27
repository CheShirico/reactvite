import { cn } from '@/lib/utils'
import type { Product } from '../shared/catalog.ts'
import { sitePhotoUrl } from '../shared/studio.ts'
import { photos } from './photos.ts'
import { ProductArt } from './ProductArt.tsx'
import { useSitePhotos } from './sitePhotos.ts'

interface Props {
  product: Product
  className?: string
  /** Ширина картинки на экране, чтобы браузер выбрал подходящий файл. */
  sizes: string
}

/** Фото товара, а если его нет — рисунок. Название всегда есть рядом текстом, поэтому картинка декоративная. */
export function ProductImage({ product, className, sizes }: Props) {
  const version = useSitePhotos()[product.id]
  // заменённое в «Фотостудии» фото — один файл 640 px без набора размеров
  const photo = version ? { src: sitePhotoUrl(product.id, version), srcSet: undefined } : photos[product.id]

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
