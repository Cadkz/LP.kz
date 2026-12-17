import type { ReactNode } from 'react'
import { Container } from '../Container/Container'
import styles from './PageShell.module.css'

/** Страница сайта: отступ под шапкой, рамка --container. Начало у всех страниц светлое (18.12.2026). */
export function PageShell({ children }: { children: ReactNode }) {
  return (
    <main>
      <Container className={styles.page}>{children}</Container>
    </main>
  )
}
