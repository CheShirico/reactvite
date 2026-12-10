import { useEffect, useState } from 'react'

const STORAGE_KEY = 'old-bricks-theme'

export type Theme = 'light' | 'dark'

// Цвет панели браузера на телефоне, совпадает с --bg в index.css.
const barColor: Record<Theme, string> = { light: '#f6f1ea', dark: '#100d0c' }

function savedTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function useTheme() {
  // Начальное значение уже выставил скрипт в index.html.
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'))

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', barColor[theme])
  }, [theme])

  // Пока тему не выбрали вручную, следим за настройкой устройства.
  useEffect(() => {
    const light = window.matchMedia('(prefers-color-scheme: light)')
    function follow() {
      if (!savedTheme()) setTheme(light.matches ? 'light' : 'dark')
    }
    light.addEventListener('change', follow)
    return () => light.removeEventListener('change', follow)
  }, [])

  function toggle() {
    const next = theme === 'dark' ? 'light' : 'dark'
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Хранилище недоступно: выбор действует до перезагрузки.
    }
    setTheme(next)
  }

  return { theme, toggle }
}
