'use client'

import { useEffect } from 'react'

const SELECTOR = '[data-reveal]'

/** Блок начинает проявляться, как только его верх показался из-под нижнего края экрана
 *  (08.12.2026: раньше ждали 92 % высоты — при быстрой прокрутке были видны пустые места). */
const ROOT_MARGIN = '0px'
const ENTER_LINE = 0.92

/**
 * Запускает появление при прокрутке для всех элементов с data-reveal (карточки, блоки Reveal,
 * заголовки секций). Перенесено из cad.kz. Элемент ниже экрана получает data-reveal="wait"
 * (скрыт в CSS), а как только входит в экран — "in", и CSS доигрывает анимацию по времени:
 * гладко при любой прокрутке. Уже видимое при загрузке остаётся как есть. Если страницу
 * перемахнули одним прыжком (клавиша End, якорь), блоки выше экрана тоже показываются —
 * за этим следит проверка при прокрутке. Новые блоки после перехода по ссылке подхватываются
 * сами. При prefers-reduced-motion ничего не делает — всё видно сразу.
 */
export function RevealObserver() {
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const waiting = new Set<HTMLElement>()
    const show = (el: HTMLElement) => {
      el.dataset.reveal = 'in'
      waiting.delete(el)
      io.unobserve(el)
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target instanceof HTMLElement) show(entry.target)
        }
      },
      { rootMargin: ROOT_MARGIN },
    )

    const register = (el: Element) => {
      if (!(el instanceof HTMLElement)) return
      const state = el.dataset.reveal
      if (state === 'in' || state === 'done') return
      // Уже ждёт (наблюдатель перезапустился) — снова следим, состояние не трогаем.
      if (state !== 'wait') {
        // Уже в экране (или выше) — показываем без анимации, чтобы ничего не мигало.
        if (el.getBoundingClientRect().top < window.innerHeight * ENTER_LINE) {
          el.dataset.reveal = 'done'
          return
        }
        el.dataset.reveal = 'wait'
      }
      waiting.add(el)
      io.observe(el)
    }

    const scan = (root: ParentNode) => {
      if (root instanceof Element && root.matches(SELECTOR)) register(root)
      for (const el of root.querySelectorAll(SELECTOR)) register(el)
    }

    scan(document)

    // Прыжок через блок за один кадр наблюдатель не замечает: показываем всё, что уже выше линии.
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const line = window.innerHeight * ENTER_LINE
        for (const el of waiting) {
          if (el.getBoundingClientRect().top < line) show(el)
        }
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })

    // Переходы по сайту без перезагрузки: новые блоки появляются в DOM — регистрируем их
    // до отрисовки (колбэк MutationObserver выполняется раньше кадра).
    const mo = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) scan(node)
        }
      }
    })
    mo.observe(document.body, { childList: true, subtree: true })

    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
      mo.disconnect()
      io.disconnect()
    }
  }, [])

  return null
}
