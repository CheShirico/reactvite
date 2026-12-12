import AddShoppingCartIcon from '@mui/icons-material/AddShoppingCart'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardActions from '@mui/material/CardActions'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import { formatPrice, type Product } from '../shared/catalog.ts'
import { ProductImage } from './ProductImage.tsx'
import { Stepper } from './Stepper.tsx'
import type { useCart } from './useCart.ts'

export function ProductCard({ product, cart }: { product: Product; cart: ReturnType<typeof useCart> }) {
  const quantity = cart.quantityOf(product.id)

  return (
    <Card component="article" sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <ProductImage product={product} sx={{ aspectRatio: '1' }} />
      <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', p: { xs: 1.25, sm: 2 }, pb: { xs: 0.5, sm: 1 } }}>
        <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.6 }}>
          {product.category}
        </Typography>
        <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 500, lineHeight: 1.35, fontSize: { xs: '0.9rem', sm: '1rem' } }}>
          {product.name}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, display: { xs: 'none', sm: 'block' } }}>
          {product.description}
        </Typography>
        <Typography variant="h6" component="p" sx={{ mt: 'auto', pt: 1, whiteSpace: 'nowrap' }}>
          {formatPrice(product.price)}
        </Typography>
      </CardContent>
      <CardActions sx={{ p: { xs: 1.25, sm: 2 }, pt: { xs: 0.5, sm: 0 }, display: 'block' }}>
        {quantity ? (
          <Stepper name={product.name} quantity={quantity} onChange={(next) => cart.setQuantity(product.id, next)} />
        ) : (
          <Button
            variant="contained"
            fullWidth
            startIcon={<AddShoppingCartIcon sx={{ display: { xs: 'none', sm: 'block' } }} />}
            onClick={() => cart.setQuantity(product.id, 1)}
            aria-label={`В корзину: ${product.name}`}
            sx={{ minHeight: 42 }}
          >
            В корзину
          </Button>
        )}
      </CardActions>
    </Card>
  )
}
