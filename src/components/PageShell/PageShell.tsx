import type { ReactNode } from 'react'
import { Container } from '../Container/Container'
import styles from './PageShell.module.css'

/** Обычная страница: отступ под шапкой, рамка --container, текст слева (шаблон «Чтение» cad.kz). */
export function PageShell({ children }: { children: ReactNode }) {
  return (
    <main>
      <Container className={styles.page}>{children}</Container>
    </main>
  )
}
