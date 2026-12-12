import type { Product } from '../shared/catalog.ts'
import { photos } from './photos.ts'
import { ProductArt } from './ProductArt.tsx'

/** Фото товара, а если его нет — рисунок. Название всегда есть рядом текстом, поэтому картинка декоративная. */
export function ProductImage({ product }: { product: Product }) {
  const photo = photos[product.id]
  if (!photo) return <ProductArt kind={product.art} />

  return <img className="product-photo" src={photo.src} alt="" loading="lazy" decoding="async" style={{ objectPosition: photo.position }} />
}
