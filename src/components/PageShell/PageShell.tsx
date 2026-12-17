import type { ReactNode } from 'react'
import { Container } from '../Container/Container'
import styles from './PageShell.module.css'

/** Обычная страница: отступ под шапкой, рамка --container, текст слева (шаблон «Чтение» cad.kz). band — страница
 * начинается тёмным экраном от края до края (его рисует сама страница: `bandStyles.full`). */
export function PageShell({ children, band = false }: { children: ReactNode; band?: boolean }) {
  return (
    <main className={band ? styles.band : undefined}>
      <Container className={band ? undefined : styles.page}>{children}</Container>
    </main>
  )
}
