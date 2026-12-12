import { createTheme } from '@mui/material/styles'

// Тема Material UI. Атрибут data-theme и ключ выбора темы те же, что читает скрипт в index.html.
export const MODE_STORAGE_KEY = 'old-bricks-theme'

/** Цвет панели браузера на телефоне: совпадает с цветом верхней панели. */
export const barColor = { light: '#ad3f24', dark: '#121212' } as const

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'data-theme' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: barColor.light },
        secondary: { main: '#8a5f14' },
        background: { default: '#f5f5f5' },
      },
    },
    dark: {
      palette: {
        primary: { main: '#f0795a' },
        secondary: { main: '#e2b25c' },
      },
    },
  },
  typography: {
    fontFamily: "'Roboto Variable', Roboto, system-ui, 'Segoe UI', sans-serif",
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        '@media (prefers-reduced-motion: no-preference)': {
          html: { scrollBehavior: 'smooth' },
        },
      },
    },
  },
})
