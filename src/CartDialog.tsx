import CloseIcon from '@mui/icons-material/Close'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import Stack from '@mui/material/Stack'
import { useTheme } from '@mui/material/styles'
import TextField from '@mui/material/TextField'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useState, type FormEvent } from 'react'
import { formatPrice } from '../shared/catalog.ts'
import { parseOrder, type OrderRequest } from '../shared/order.ts'
import { ProductImage } from './ProductImage.tsx'
import { Stepper } from './Stepper.tsx'
import type { useCart } from './useCart.ts'

interface Props {
  open: boolean
  onClose: () => void
  cart: ReturnType<typeof useCart>
}

export function CartDialog({ open, onClose, cart }: Props) {
  const theme = useTheme()
  const wide = useMediaQuery(theme.breakpoints.up('sm'), { noSsr: true })
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [orderId, setOrderId] = useState<number | null>(null)

  function close() {
    setOrderId(null)
    setError('')
    onClose()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const order: OrderRequest = {
      name: String(form.get('name') ?? ''),
      phone: String(form.get('phone') ?? ''),
      comment: String(form.get('comment') ?? ''),
      items: cart.lines.map(({ product, quantity }) => ({ id: product.id, quantity })),
    }

    const checked = parseOrder(order)
    if (!checked.ok) {
      setError(checked.error)
      return
    }

    setSending(true)
    setError('')
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(order),
      })
      const data: { id?: number; error?: string } = await response.json()
      if (!response.ok || data.id === undefined) {
        setError(data.error ?? 'Не удалось отправить заказ')
        return
      }
      setOrderId(data.id)
      cart.clear()
    } catch {
      setError('Нет связи с сервером, попробуйте ещё раз')
    } finally {
      setSending(false)
    }
  }

  return (
    <Drawer
      // на телефоне корзина выезжает снизу, на широком экране — справа
      anchor={wide ? 'right' : 'bottom'}
      open={open}
      onClose={close}
      // закрытая корзина остаётся в странице, чтобы набранные имя и телефон не пропадали
      ModalProps={{ keepMounted: true }}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': 'cart-title',
          sx: { width: { sm: 440 }, maxHeight: { xs: '92dvh', sm: '100%' }, borderRadius: { xs: '16px 16px 0 0', sm: 0 } },
        },
      }}
    >
      <Toolbar sx={{ position: 'sticky', top: 0, zIndex: 1, flexShrink: 0, bgcolor: 'inherit', backgroundImage: 'inherit' }}>
        <Typography id="cart-title" variant="h6" component="h2" sx={{ flexGrow: 1 }}>
          {orderId === null ? 'Корзина' : 'Заказ принят'}
        </Typography>
        <IconButton edge="end" onClick={close} aria-label="Закрыть корзину">
          <CloseIcon />
        </IconButton>
      </Toolbar>

      <Box sx={{ px: { xs: 2, sm: 3 }, pb: 'calc(24px + env(safe-area-inset-bottom))' }}>
        {orderId !== null ? (
          <Alert severity="success" role="status">
            Номер заказа — <strong>№ {orderId}</strong>. Мы позвоним, чтобы подтвердить его. Оплата при получении.
          </Alert>
        ) : cart.lines.length === 0 ? (
          <Stack spacing={2} sx={{ alignItems: 'center', py: 4 }}>
            <Typography color="text.secondary">В корзине пока пусто.</Typography>
            <Button variant="contained" onClick={close}>
              Выбрать товары
            </Button>
          </Stack>
        ) : (
          <>
            <List disablePadding>
              {cart.lines.map(({ product, quantity }) => (
                <ListItem key={product.id} divider disableGutters sx={{ gap: 1.5 }}>
                  <ProductImage product={product} sx={{ width: 56, height: 56, flexShrink: 0, borderRadius: 1, '@media (max-width: 359px)': { display: 'none' } }} />
                  <ListItemText primary={product.name} secondary={formatPrice(product.price * quantity)} sx={{ minWidth: 0 }} />
                  <Stepper name={product.name} quantity={quantity} onChange={(next) => cart.setQuantity(product.id, next)} />
                </ListItem>
              ))}
            </List>

            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', py: 2 }}>
              <Typography variant="subtitle1">Итого</Typography>
              <Typography variant="h5" component="strong">
                {formatPrice(cart.total)}
              </Typography>
            </Stack>

            <Stack component="form" spacing={2} onSubmit={submit} noValidate>
              <TextField name="name" label="Имя" autoComplete="name" required slotProps={{ htmlInput: { maxLength: 80 } }} />
              <TextField
                name="phone"
                label="Телефон"
                type="tel"
                autoComplete="tel"
                placeholder="+7 700 000 00 00"
                required
                slotProps={{ htmlInput: { maxLength: 30 } }}
              />
              <TextField name="comment" label="Комментарий" multiline minRows={2} slotProps={{ htmlInput: { maxLength: 500 } }} />
              {error && <Alert severity="error">{error}</Alert>}
              <Button type="submit" variant="contained" size="large" loading={sending}>
                Оформить заказ
              </Button>
              <Typography variant="caption" color="text.secondary">
                Оформляя заказ, вы соглашаетесь на обработку имени и телефона для связи по нему.
              </Typography>
            </Stack>
          </>
        )}
      </Box>
    </Drawer>
  )
}
