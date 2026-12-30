import type { ReactNode } from 'react'
import styles from './CardGrid.module.css'

/**
 * Сетка карточек: 1 колонка на телефоне, 2 от 640 px, 3 от 960 px. four — карточек ровно четыре: 2 × 2, а от
 * 1200 px в один ряд, чтобы последняя не оставалась одна (30.12.2026).
 */
export function CardGrid({ children, four = false }: { children: ReactNode; four?: boolean }) {
  return <ul className={four ? `${styles.grid} ${styles.four}` : styles.grid}>{children}</ul>
}
