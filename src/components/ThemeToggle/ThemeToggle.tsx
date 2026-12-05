'use client'

import { Moon, Sun } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { THEME_STORAGE_KEY } from '@/domain/siteTheme.mjs'
import { DEFAULT_THEME_FX, switchTheme } from '@/lib/themeSwitch'
import styles from './ThemeToggle.module.css'

/**
 * Кнопка шапки «тёмная / светлая тема». Значок выбирает CSS ещё до загрузки скрипта,
 * поэтому он не мигает; выбор сохраняется в браузере и подхватывается другими вкладками.
 * Новая тема раскрывается от кнопки (эффект DEFAULT_THEME_FX).
 */
export function ThemeToggle() {
  const button = useRef<HTMLButtonElement>(null)
  const [dark, setDark] = useState<boolean | null>(null)
  useEffect(() => {
    setDark(document.documentElement.dataset.siteTheme === 'dark')
    const storage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY && event.key !== null) return
      let preference: string | null = null
      try {
        preference = localStorage.getItem(THEME_STORAGE_KEY)
      } catch {}
      const next = preference === 'dark'
      document.documentElement.dataset.siteTheme = next ? 'dark' : 'light'
      setDark(next)
    }
    window.addEventListener('storage', storage)
    return () => window.removeEventListener('storage', storage)
  }, [])
  const toggle = () => setDark(switchTheme(DEFAULT_THEME_FX, button.current) === 'dark')
  const label =
    dark === null ? 'Переключить тему' : dark ? 'Включить светлую тему' : 'Включить тёмную тему'
  return (
    <button
      ref={button}
      type="button"
      className={styles.toggle}
      aria-label={label}
      title={label}
      onClick={toggle}
    >
      <Moon className={styles.moon} size={20} strokeWidth={1.75} aria-hidden />
      <Sun className={styles.sun} size={20} strokeWidth={1.75} aria-hidden />
    </button>
  )
}
