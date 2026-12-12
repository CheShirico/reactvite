import Box from '@mui/material/Box'
import type { SxProps, Theme } from '@mui/material/styles'
import type { Product } from '../shared/catalog.ts'
import { photos } from './photos.ts'
import { ProductArt } from './ProductArt.tsx'

/** Фото товара, а если его нет — рисунок. Название всегда есть рядом текстом, поэтому картинка декоративная. */
export function ProductImage({ product, sx }: { product: Product; sx?: SxProps<Theme> }) {
  const photo = photos[product.id]

  return (
    <Box
      sx={[
        { position: 'relative', display: 'grid', placeItems: 'center', overflow: 'hidden', bgcolor: 'action.hover', color: 'primary.main' },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {photo ? (
        <Box
          component="img"
          src={photo.src}
          alt=""
          loading="lazy"
          decoding="async"
          sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: photo.position }}
        />
      ) : (
        <ProductArt kind={product.art} />
      )}
    </Box>
  )
}
