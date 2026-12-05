import { THEME_STORAGE_KEY } from '@/domain/siteTheme.mjs'

/**
 * Эффекты перехода между темами (View Transitions, анимации — в src/styles/base.css):
 * circle — круг растёт от кнопки; soft — тот же круг с мягким краем;
 * diagonal — косая шторка слева направо; blinds — жалюзи сверху вниз.
 */
export const THEME_FX = ['circle', 'soft', 'diagonal', 'blinds'] as const
export type ThemeFx = (typeof THEME_FX)[number]

/** Эффект кнопки в шапке. Поменять после выбора владельца на странице /theme-test. */
export const DEFAULT_THEME_FX: ThemeFx = 'circle'

export type SiteTheme = 'light' | 'dark'

/**
 * Переключает тему с эффектом, который начинается из центра кнопки origin. Где браузер не
 * умеет View Transitions или у человека включено «меньше движения» — мгновенно.
 */
export function switchTheme(fx: ThemeFx, origin: HTMLElement | null): SiteTheme {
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
  root.dataset.themeFx = fx
  const transition = document.startViewTransition(apply)
  transition.finished.finally(() => {
    delete root.dataset.themeFx
  })
  return next
}
