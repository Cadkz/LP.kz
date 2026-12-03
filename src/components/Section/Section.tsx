import type { ReactNode } from 'react'
import { Container } from '../Container/Container'
import styles from './Section.module.css'

/** Секция страницы: заголовок h2 с действием справа (ссылка «Все …») и содержимое. */
export function Section({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className={styles.section}>
      <Container>
        <div className={styles.head}>
          <h2>{title}</h2>
          {action}
        </div>
        {children}
      </Container>
    </section>
  )
}
