'use client'

import { ArrowLeft, ArrowRight, MoveHorizontal } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import styles from './CardSlider.module.css'

type Props = {
  children: ReactNode
  /**
   * trainers — лента на всех ширинах: телефон — две карточки целиком, дальше 3 / 4.
   * courses — лента только на телефоне (карточка --card-strip, следующая видна краем),
   * от 640 px — обычная сетка 2 / 3 колонки без стрелок.
   */
  variant?: 'trainers' | 'courses'
}

type View = { first: number; last: number; total: number; progress: number; size: number }

/**
 * Лента карточек с прокруткой вбок (свой код, без библиотек каруселей): пальцем, колесом или
 * стрелками, карточки встают по краю (scroll-snap). Под лентой — полоса положения, подсказка
 * «Листайте» и «1–2 из 6» (мобильный аудит 08.12.2026: без подсказки ленту на телефоне не
 * замечают). Стрелка у края неактивна. Без скриптов — обычная прокрутка вбок.
 */
export function CardSlider({ children, variant = 'trainers' }: Props) {
  const track = useRef<HTMLUListElement>(null)
  const [view, setView] = useState<View | null>(null)

  const update = useCallback(() => {
    const el = track.current
    if (!el) return
    const items = Array.from(el.children) as HTMLElement[]
    if (!items.length || el.scrollWidth <= el.clientWidth + 1) {
      setView(null)
      return
    }
    const left = el.getBoundingClientRect().left
    // Видимые целиком (с запасом в 2 px на округление).
    const visible = items
      .map((item, i) => ({ i, rect: item.getBoundingClientRect() }))
      .filter(({ rect }) => rect.left >= left - 2 && rect.right <= left + el.clientWidth + 2)
    const first = visible[0]?.i ?? 0
    const last = visible.at(-1)?.i ?? first
    setView({
      first,
      last,
      total: items.length,
      size: el.clientWidth / el.scrollWidth,
      progress: el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth),
    })
  }, [])

  useEffect(() => {
    const el = track.current
    if (!el) return
    update()
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [update])

  const go = (direction: 1 | -1) => {
    const el = track.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: 'smooth' })
  }

  const atStart = !view || view.first === 0
  const atEnd = !view || view.last === view.total - 1

  return (
    <div className={`${styles.slider} ${styles[variant]}`}>
      <ul ref={track} className={styles.track}>
        {children}
      </ul>
      {view && (
        <div className={styles.controls}>
          <div className={styles.bar} aria-hidden="true">
            <span
              className={styles.thumb}
              ref={(node) => {
                // Ширина и положение бегунка — через CSS-переменные (inline-style в проекте запрещён).
                node?.style.setProperty('--thumb-size', String(view.size))
                node?.style.setProperty('--thumb-shift', String(view.progress))
              }}
            />
          </div>
          <div className={styles.row}>
            <p className={styles.hint}>
              <MoveHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
              Листайте
              <span className={styles.count}>
                {view.first + 1}
                {view.last > view.first ? `–${view.last + 1}` : ''} из {view.total}
              </span>
            </p>
            <div className={styles.arrows}>
              <button
                type="button"
                className={styles.arrow}
                aria-label="Назад"
                disabled={atStart}
                onClick={() => go(-1)}
              >
                <ArrowLeft size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={styles.arrow}
                aria-label="Дальше"
                disabled={atEnd}
                onClick={() => go(1)}
              >
                <ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
