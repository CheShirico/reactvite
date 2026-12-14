import { useEffect, useState } from 'react'

// Тот же ключ читает скрипт в index.html, выбор посетителя переживает смену дизайна.
const STORAGE_KEY = 'old-bricks-theme'

export type Theme = 'light' | 'dark'

// Цвет панели браузера на телефоне, совпадает с --background в index.css.
const barColor: Record<Theme, string> = { light: '#fbf8f5', dark: '#0f0c0b' }

function savedTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function useTheme() {
  // Начальное значение уже выставил скрипт в index.html.
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'))

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', barColor[theme])
  }, [theme])

  // Пока тему не выбрали вручную, следим за настройкой устройства.
  useEffect(() => {
    const light = window.matchMedia('(prefers-color-scheme: light)')
    function follow() {
      const saved = savedTheme()
      if (saved !== 'light' && saved !== 'dark') setTheme(light.matches ? 'light' : 'dark')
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
