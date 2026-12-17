'use client'

import { ArrowRight, MoveHorizontal } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { type KeyboardEvent, useRef, useState } from 'react'
import { plural } from '@/domain/homeStats.mjs'
import type { Direction } from '@/lib/homePage'
import styles from './HeroStage.module.css'

const SIZES = '(min-width: 1200px) 1060px, (min-width: 960px) 80vw, 130vw'

/** Чертёж и модель одного кадра: граница между ними — переменная --split (проценты). */
function Model({ direction, first }: { direction: Direction; first: boolean }) {
  const common = { alt: '', fill: true, sizes: SIZES, draggable: false } as const
  return (
    <>
      <Image
        {...common}
        src={direction.image}
        quality={90}
        priority={first}
        className={styles.model}
      />
      {direction.blueprint && (
        <Image
          {...common}
          src={direction.blueprint}
          priority={first}
          className={styles.blueprint}
        />
      )}
    </>
  )
}

/**
 * Сцена первого экрана (18.12.2026): модель направления, у которой часть кадра — чертёж. Границу
 * можно двигать (ползунок во всю сцену, работает и с клавиатуры). Под сценой — направления
 * обучения: выбор меняет модель, программы, число курсов и ближайший старт. Без скриптов видна
 * первая модель, а направления остаются ссылками в каталог.
 */
export function HeroStage({ directions }: { directions: Direction[] }) {
  const [active, setActive] = useState(0)
  // Остальные картинки грузим, когда человек потянулся к выбору, а не вместе со страницей.
  const [ready, setReady] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const current = directions[active] ?? directions[0]
  if (!current) return null

  const select = (index: number) => {
    setReady(true)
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
      <div className={styles.scene} ref={stage}>
        <div key={current.slug} className={styles.frame} data-split={current.blueprint ? '' : null}>
          <Model direction={current} first={active === 0} />
        </div>
        {ready && (
          <div className={styles.preload} aria-hidden="true">
            {directions.map((direction) => (
              <div key={direction.slug}>
                <Model direction={direction} first={false} />
              </div>
            ))}
          </div>
        )}
        {current.blueprint && (
          <>
            <input
              type="range"
              min={4}
              max={96}
              defaultValue={38}
              className={styles.range}
              aria-label="Граница между чертежом и моделью"
              onInput={(event) =>
                stage.current?.style.setProperty('--split', `${event.currentTarget.value}%`)
              }
            />
            <span className={styles.handle} aria-hidden="true">
              <MoveHorizontal size={20} strokeWidth={1.75} />
            </span>
          </>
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
