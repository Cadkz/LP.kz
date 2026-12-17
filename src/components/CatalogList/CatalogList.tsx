'use client'

import { type ReactNode, useState } from 'react'
import { plural } from '@/domain/homeStats.mjs'
import { Button } from '../Button/Button'
import styles from './CatalogList.module.css'

/** Сколько курсов видно сразу (мобильный аудит 08.12.2026: порциями, начать с 12). */
const FIRST = 12

/**
 * Список курсов каталога: первые 12 карточек, остальные — кнопкой «Показать ещё N курсов».
 * Все карточки уже в разметке (поиск и поисковики их видят), скрыты только стилями.
 */
export function CatalogList({ children, total }: { children: ReactNode; total: number }) {
  const [all, setAll] = useState(false)
  const rest = total - FIRST
  return (
    <>
      <h2 className="visually-hidden">Список курсов</h2>
      <ul className={styles.grid} data-limited={all || rest <= 0 ? undefined : ''}>
        {children}
      </ul>
      {!all && rest > 0 && (
        <div className={styles.more}>
          <Button variant="outline" onClick={() => setAll(true)}>
            Показать ещё {rest} {plural(rest, 'курс', 'курса', 'курсов')}
          </Button>
        </div>
      )}
    </>
  )
}
