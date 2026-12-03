import type { ReactNode } from 'react'
import styles from './CardGrid.module.css'

/** Сетка карточек: 1 колонка на телефоне, 2 от 640 px, 3 от 960 px. */
export function CardGrid({ children }: { children: ReactNode }) {
  return <ul className={styles.grid}>{children}</ul>
}
