'use client'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import styles from './TrainerSlider.module.css'

/**
 * Лента карточек с прокруткой вбок (свой код, без библиотек каруселей): пальцем или колесом,
 * карточки встают по краю (scroll-snap); стрелки от 640 px листают на ширину видимой части.
 * Стрелка у края ленты неактивна. Без скриптов — обычная прокрутка вбок.
 */
export function TrainerSlider({ children }: { children: ReactNode }) {
  const track = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState({ start: true, end: false })

  const update = useCallback(() => {
    const el = track.current
    if (!el) return
    setEdges({
      start: el.scrollLeft <= 1,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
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

  return (
    <div className={styles.slider}>
      <ul ref={track} className={styles.track}>
        {children}
      </ul>
      {!(edges.start && edges.end) && (
        <div className={styles.arrows}>
          <button
            type="button"
            className={styles.arrow}
            aria-label="Назад"
            disabled={edges.start}
            onClick={() => go(-1)}
          >
            <ArrowLeft size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.arrow}
            aria-label="Дальше"
            disabled={edges.end}
            onClick={() => go(1)}
          >
            <ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
