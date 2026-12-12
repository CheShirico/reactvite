import DarkModeIcon from '@mui/icons-material/DarkMode'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import LightModeIcon from '@mui/icons-material/LightMode'
import LocalBarIcon from '@mui/icons-material/LocalBar'
import PaymentsIcon from '@mui/icons-material/Payments'
import PhoneIcon from '@mui/icons-material/Phone'
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import AppBar from '@mui/material/AppBar'
import Badge from '@mui/material/Badge'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Container from '@mui/material/Container'
import Fab from '@mui/material/Fab'
import Grid from '@mui/material/Grid'
import IconButton from '@mui/material/IconButton'
import ImageList from '@mui/material/ImageList'
import ImageListItem from '@mui/material/ImageListItem'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import { useColorScheme } from '@mui/material/styles'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Toolbar from '@mui/material/Toolbar'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useEffect, useState } from 'react'
import { categories, formatPrice, products, type Category } from '../shared/catalog.ts'
import { CartDialog } from './CartDialog.tsx'
import { photos } from './photos.ts'
import { ProductCard } from './ProductCard.tsx'
import { barColor } from './theme.ts'
import { useCart } from './useCart.ts'

type Filter = Category | 'Все'

const filters: Filter[] = ['Все', ...categories]

// Фото на первом экране: берутся из тех же товаров, поэтому авторы уже указаны внизу.
const heroPhotos = [
  { id: 'cobbler-shaker', size: 2 },
  { id: 'coupe-glasses', size: 1 },
  { id: 'jigger', size: 1 },
]

const plural = new Intl.PluralRules('ru-RU')
const itemWords: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'товар', few: 'товара' }

function countItems(count: number) {
  return `${count} ${itemWords[plural.select(count)] ?? 'товаров'}`
}

function ThemeToggle() {
  const { mode, systemMode, setMode } = useColorScheme()
  const resolved = (mode === 'system' ? systemMode : mode) ?? 'light'
  const label = resolved === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'

  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', barColor[resolved])
  }, [resolved])

  return (
    <Tooltip title={label}>
      <IconButton color="inherit" onClick={() => setMode(resolved === 'dark' ? 'light' : 'dark')} aria-label={label}>
        {resolved === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}
      </IconButton>
    </Tooltip>
  )
}

function App() {
  const cart = useCart()
  const [filter, setFilter] = useState<Filter>('Все')
  const [cartOpen, setCartOpen] = useState(false)

  const visible = filter === 'Все' ? products : products.filter((product) => product.category === filter)

  return (
    <>
      <AppBar position="sticky">
        <Container maxWidth="lg" disableGutters>
          <Toolbar>
            <LocalBarIcon sx={{ mr: 1.5 }} />
            <Typography variant="h6" component="a" href="/" noWrap sx={{ flexGrow: 1, color: 'inherit', textDecoration: 'none' }}>
              Old Bricks Bar
            </Typography>
            <ThemeToggle />
            <IconButton color="inherit" edge="end" onClick={() => setCartOpen(true)} aria-label={`Корзина: ${countItems(cart.count)}`}>
              <Badge badgeContent={cart.count} color="secondary">
                <ShoppingCartIcon />
              </Badge>
            </IconButton>
          </Toolbar>
        </Container>
      </AppBar>

      <main>
        <Container maxWidth="lg" sx={{ py: { xs: 4, md: 8 } }}>
          <Grid container spacing={4} sx={{ alignItems: 'center' }}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Typography variant="overline" color="primary">
                Домашний бар
              </Typography>
              <Typography variant="h3" component="h1" sx={{ fontSize: { xs: '2.125rem', sm: '3rem' } }}>
                Смешивайте как за стойкой
              </Typography>
              <Typography variant="h6" component="p" color="text.secondary" sx={{ mt: 2, fontWeight: 400, fontSize: { xs: '1.05rem', sm: '1.25rem' } }}>
                Шейкеры, инструменты, бокалы и готовые наборы для коктейлей дома.
              </Typography>
              <Button variant="contained" size="large" href="#catalog" sx={{ mt: 3 }}>
                Смотреть каталог
              </Button>
              <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap', mt: 3 }}>
                <Chip icon={<PaymentsIcon />} label="Оплата при получении" variant="outlined" />
                <Chip icon={<PhoneIcon />} label="Подтверждаем заказ по телефону" variant="outlined" />
              </Stack>
            </Grid>
            <Grid size={{ md: 6 }} sx={{ display: { xs: 'none', md: 'block' } }} aria-hidden="true">
              <ImageList variant="quilted" cols={3} rowHeight={176} gap={8} sx={{ m: 0 }}>
                {heroPhotos.map(({ id, size }) => (
                  <ImageListItem key={id} cols={size} rows={size} sx={{ borderRadius: 1, overflow: 'hidden', boxShadow: 3 }}>
                    <img src={photos[id]?.src} alt="" />
                  </ImageListItem>
                ))}
              </ImageList>
            </Grid>
          </Grid>
        </Container>

        <Box component="section" id="catalog" aria-labelledby="catalog-title" sx={{ scrollMarginTop: { xs: 56, sm: 64 }, pb: 6 }}>
          <Container maxWidth="lg">
            <Typography id="catalog-title" variant="h5" component="h2" sx={{ pb: 1 }}>
              Каталог
            </Typography>
          </Container>

          <Box sx={{ position: 'sticky', top: { xs: 56, sm: 64 }, zIndex: 'appBar', bgcolor: 'background.default', borderBottom: 1, borderColor: 'divider', mb: 2 }}>
            <Container maxWidth="lg" disableGutters>
              <Tabs value={filter} onChange={(_, value: Filter) => setFilter(value)} variant="scrollable" allowScrollButtonsMobile aria-label="Категории">
                {filters.map((item) => (
                  <Tab key={item} value={item} label={item} aria-controls="products" />
                ))}
              </Tabs>
            </Container>
          </Box>

          <Container maxWidth="lg" id="products" role="tabpanel" sx={{ px: { xs: 1, sm: 3 } }}>
            <Grid container spacing={{ xs: 1, sm: 2 }}>
              {visible.map((product) => (
                <Grid key={product.id} size={{ xs: 6, sm: 4, md: 3 }}>
                  <ProductCard product={product} cart={cart} />
                </Grid>
              ))}
            </Grid>
          </Container>
        </Box>
      </main>

      {/* на телефоне оставляем место под плавающую кнопку корзины */}
      <Box component="footer" sx={{ borderTop: 1, borderColor: 'divider', pt: 4, pb: { xs: cart.count > 0 ? 12 : 4, sm: 4 } }}>
        <Container maxWidth="lg">
          <Typography variant="subtitle1" sx={{ fontWeight: 500 }}>
            The Old Bricks Bar
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Товары и цены на сайте примерные, фотографии иллюстративные.
          </Typography>
          <Accordion variant="outlined" disableGutters>
            <AccordionSummary expandIcon={<ExpandMoreIcon />} id="credits-title" aria-controls="credits">
              <Typography variant="body2">Авторы фотографий</Typography>
            </AccordionSummary>
            <AccordionDetails id="credits">
              <Typography variant="body2" color="text.secondary">
                Фото обрезаны под формат карточки.
              </Typography>
              <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5, typography: 'body2', color: 'text.secondary' }}>
                {products.map((product) => {
                  const photo = photos[product.id]
                  return (
                    photo && (
                      <li key={product.id}>
                        <Link href={photo.source} target="_blank" rel="noreferrer">
                          {product.name}
                        </Link>
                        : {photo.author},{' '}
                        <Link href={photo.licenseUrl} target="_blank" rel="noreferrer">
                          {photo.license}
                        </Link>
                      </li>
                    )
                  )
                })}
              </Box>
            </AccordionDetails>
          </Accordion>
        </Container>
      </Box>

      {cart.count > 0 && (
        <Fab
          variant="extended"
          color="primary"
          onClick={() => setCartOpen(true)}
          sx={{
            display: { xs: 'flex', sm: 'none' },
            justifyContent: 'space-between',
            position: 'fixed',
            left: 16,
            right: 16,
            bottom: 'calc(12px + env(safe-area-inset-bottom))',
            px: 3,
          }}
        >
          <span>{countItems(cart.count)}</span>
          <strong>{formatPrice(cart.total)}</strong>
        </Fab>
      )}

      <CartDialog open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} />
    </>
  )
}

export default App
