import { THEME_STORAGE_KEY } from '@/domain/siteTheme.mjs'

export type SiteTheme = 'light' | 'dark'

/**
 * Переключает тему: новая тема растекается мягким кругом из центра кнопки origin
 * (View Transitions, анимация — в src/styles/base.css; выбор владельца 06.12.2026).
 * Где браузер так не умеет или у человека включено «меньше движения» — мгновенно.
 */
export function switchTheme(origin: HTMLElement | null): SiteTheme {
  const root = document.documentElement
  const next: SiteTheme = root.dataset.siteTheme === 'dark' ? 'light' : 'dark'
  const apply = () => {
    root.dataset.siteTheme = next
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {}
  }
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (calm || typeof document.startViewTransition !== 'function') {
    apply()
    return next
  }
  const box = origin?.getBoundingClientRect()
  const x = box ? box.left + box.width / 2 : window.innerWidth / 2
  const y = box ? box.top + box.height / 2 : 0
  // Радиус до самого дальнего угла экрана: круг закрывает весь экран.
  const radius = Math.ceil(
    Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)),
  )
  root.style.setProperty('--fx-x', `${Math.round(x)}px`)
  root.style.setProperty('--fx-y', `${Math.round(y)}px`)
  root.style.setProperty('--fx-r', `${radius}px`)
  root.dataset.themeFx = ''
  const transition = document.startViewTransition(apply)
  transition.finished.finally(() => {
    delete root.dataset.themeFx
  })
  return next
}
