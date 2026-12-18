'use client'

import { ArrowRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { type KeyboardEvent, useRef, useState } from 'react'
import { plural } from '@/domain/homeStats.mjs'
import type { Direction } from '@/lib/homePage'
import styles from './HeroStage.module.css'

const SIZES = '(min-width: 1200px) 700px, (min-width: 960px) 56vw, 92vw'

/**
 * Модель направления на первом экране (18.12.2026, вечер): без тёмной подложки — модель стоит
 * прямо на фоне страницы (владелец: тёмный фон «как у всех ИИ-сайтов»). Под ней — направления
 * обучения: выбор меняет модель, программы, число курсов и ближайший старт. Без скриптов видна
 * первая модель, а направления остаются ссылками в каталог.
 */
export function HeroStage({ directions }: { directions: Direction[] }) {
  const [active, setActive] = useState(0)
  // Остальные картинки грузим, когда человек потянулся к выбору, а не вместе со страницей.
  const [ready, setReady] = useState(false)
  // Появление модели — только после выбора, не при загрузке страницы.
  const [chosen, setChosen] = useState(false)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const current = directions[active] ?? directions[0]
  if (!current) return null

  const select = (index: number) => {
    setReady(true)
    if (index === active) return
    setChosen(true)
    setActive(index)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = (active + step + directions.length) % directions.length
    select(next)
    tabs.current[next]?.focus()
  }
  return (
    <div className={styles.root} onPointerEnter={() => setReady(true)}>
      <div className={styles.scene}>
        <div
          key={current.slug}
          className={styles.frame}
          data-cutout={current.cutout ? '' : null}
          data-animate={chosen ? '' : null}
        >
          <Image
            src={current.image}
            alt=""
            fill
            sizes={SIZES}
            quality={90}
            priority={active === 0}
            draggable={false}
          />
        </div>
        {ready && (
          <div className={styles.preload} aria-hidden="true">
            {directions.map((direction) => (
              <Image
                key={direction.slug}
                src={direction.image}
                alt=""
                fill
                sizes={SIZES}
                quality={90}
              />
            ))}
          </div>
        )}
      </div>

      <div
        className={styles.tabs}
        role="tablist"
        aria-label="Направления обучения"
        onKeyDown={onKeyDown}
      >
        {directions.map((direction, i) => (
          <button
            key={direction.slug}
            ref={(node) => {
              tabs.current[i] = node
            }}
            type="button"
            role="tab"
            id={`direction-${direction.slug}`}
            aria-selected={i === active}
            aria-controls="direction-panel"
            tabIndex={i === active ? 0 : -1}
            className={styles.tab}
            onClick={() => select(i)}
            onFocus={() => setReady(true)}
          >
            {direction.title}
          </button>
        ))}
      </div>

      <div
        id="direction-panel"
        role="tabpanel"
        aria-labelledby={`direction-${current.slug}`}
        className={styles.panel}
      >
        <p className={styles.programs}>{current.programs.join(', ')}</p>
        {current.next && (
          <Link href={current.next.href} className={styles.next}>
            <span className={styles.nextLabel}>Старт {current.next.period}</span>
            <span className={styles.nextTitle}>{current.next.title}</span>
          </Link>
        )}
        <Link href={`/courses?topic=${current.slug}`} className={styles.all}>
          Смотреть {current.count} {plural(current.count, 'курс', 'курса', 'курсов')}
          <ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>
      <noscript>
        <ul>
          {directions.map((direction) => (
            <li key={direction.slug}>
              <Link href={`/courses?topic=${direction.slug}`}>{direction.title}</Link>
            </li>
          ))}
        </ul>
      </noscript>
    </div>
  )
}
