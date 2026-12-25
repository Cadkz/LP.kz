'use client'

import { type ReactNode, useState } from 'react'
import { plural } from '@/domain/homeStats.mjs'
import { Button } from '../Button/Button'
import styles from './CatalogList.module.css'

/**
 * Список курсов части каталога: первые 12 или 6 карточек (first; числа повторены в стилях), остальные — кнопкой «Показать ещё N курсов».
 * Все карточки уже в разметке (поиск и поисковики их видят), скрыты только стилями.
 */
export function CatalogList({
  children,
  total,
  first,
}: {
  children: ReactNode
  total: number
  first: 12 | 6
}) {
  const [all, setAll] = useState(false)
  const rest = total - first
  return (
    <>
      <ul className={styles.grid} data-first={all || rest <= 0 ? undefined : first}>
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
